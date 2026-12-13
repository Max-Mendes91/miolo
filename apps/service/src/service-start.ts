import { makeBotMcpService, makeBotService, makeBrowserService, makeModelService, makeProviderService, modelDecide, routineScheduleNextRunAt } from '@miolo/agents';
import {
  lockUrl,
  makeArtifactService,
  makeBookmarkService,
  makeBrainService,
  makeCardService,
  makeConfigService,
  makeEventService,
  makeInstanceService,
  makeLockService,
  makeMediaService,
  makeModuleService,
  makeNoteService,
  makeSecretService,
  makeSettingsService,
  makeSignInService,
  makeSystemService,
  makeTerminalService,
  makeWorkflowService,
  PHONE_PAIR_PATH,
  rpcAuthorized,
  secretService,
  systemOpenUrl,
  systemShowFile,
} from '@miolo/core';
import { createHash, randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { serviceAccounts } from './service-accounts';
import { serviceArchive, serviceArchiveRestore } from './service-archive';
import { serviceBotDirs, serviceCardBots, serviceDraftsStart } from './service-bots';
import { serviceCheckoutGone } from './service-checkout';
import { serviceAttachments, serviceFiles, serviceFilesModule, serviceNoteFiles } from './service-files';
import { serviceKeyed } from './service-keyed';
import { serviceManage } from './service-manage';
import { servicePhone, servicePhoneOpen, servicePhonePair } from './service-phone';
import { servicePush } from './service-push';
import { serviceRevive } from './service-revive';
import { serviceRpc } from './service-rpc';
import { serviceSpaces } from './service-spaces';
import { serviceBotFind } from './service-tools';
import { SERVICE_HOST_DIR, serviceWeb } from './service-web';
import { SERVICE_BRAIN_REFRESH_MS, SERVICE_BUILT, SERVICE_MODULES, SERVICE_PACKAGE, SERVICE_PHONE_FOLLOW_MS, SERVICE_REQUEST_MAX_BYTES, SERVICE_ROOT, SERVICE_STOP_MS, SERVICE_WAKE_MS, SERVICE_WORKER_FLAG } from './service.constants';
import { servicePackage } from './types/service.types';
import type { ServiceToolsParams } from './types/service.types';

export async function serviceStart(dataDir: string): Promise<void> {
  const locks = makeLockService({ dataDir });
  const existing = await locks.queries.find();

  if (existing) {
    console.log(`Miolo service is already running at ${lockUrl(existing.port)} (pid ${existing.pid})`);
    return;
  }

  if (!locks.actions.claim({ pid: process.pid })) {
    console.log('Another Miolo service is starting with this data folder');
    return;
  }

  const secrets = makeSecretService({ service: secretService(dataDir) });

  await serviceArchiveRestore(dataDir, secrets);

  const configs = makeConfigService({ dataDir });
  const saved = configs.queries.read();
  const moduleBuilds = join(dataDir, 'module-builds');
  const isCustomAllowed = saved?.customModulesEnabled ?? false;

  const moduleHooks = {
    broken: (dir: string, reason: string) => console.log(`module in ${dir}: ${reason}`),
    changed: (_id?: string): void => undefined,
    examples: (): string[] => [],
    allow: async (): Promise<void> => undefined,
    toolLate: (_instanceId: string): void => undefined,
  };

  const moduleService = makeModuleService({
    roots: [SERVICE_MODULES, join(dataDir, 'modules'), ...(saved?.moduleDirs ?? [])],
    buildDir: moduleBuilds,
    depsDir: join(dataDir, 'module-deps'),
    shippedDir: SERVICE_BUILT ? join(SERVICE_ROOT, 'module-builds') : null,
    hostDir: SERVICE_HOST_DIR,
    stamp: createHash('sha256')
      .update(servicePackage.parse(await Bun.file(SERVICE_PACKAGE).json()).version)
      .update(await Bun.file(join(SERVICE_ROOT, 'bun.lock')).text().catch(() => ''))
      .digest('hex'),
    isCustom: (dir) => relative(SERVICE_MODULES, dir).startsWith('..') || isAbsolute(relative(SERVICE_MODULES, dir)),
    isCustomAllowed,
    workerCommand: [process.execPath, Bun.main, SERVICE_WORKER_FLAG],
    logs: new Map(),
    secret: async (instanceId, key) => secrets.queries.get({ instanceId, key }),
    onBroken: (dir, reason) => moduleHooks.broken(dir, reason),
    onChanged: (id) => moduleHooks.changed(id),
    onToolLate: (instanceId) => moduleHooks.toolLate(instanceId),
    version: servicePackage.parse(await Bun.file(SERVICE_PACKAGE).json()).version,
    installDir: join(dataDir, 'modules'),
    examples: () => moduleHooks.examples(),
    onAllow: async () => moduleHooks.allow(),
  });

  const { modules, broken, off } = await moduleService.queries.list();
  const pages = await serviceWeb(SERVICE_BUILT ? join(SERVICE_ROOT, 'web') : null);

  for (const [id, reason] of broken) {
    console.log(`module "${id}": ${reason}`);
  }

  const config = saved ?? configs.queries.first();

  if (!saved) {
    configs.actions.write(config);
  }

  const instances = makeInstanceService({
    dataDir,
    modules,
    broken,
    off,
    configs,
    secrets,
    state: { config, running: [], problems: [] },
    account: async ({ id }) => accounts.queries.access({ id }),
    onWrote: (instanceId) => void cards.actions.round(instanceId, { isFresh: true }),
    onRefresh: async (instanceId) => cards.actions.round(instanceId, { isFresh: true }),
  });

  const { running, problems } = instances.actions.start();

  for (const problem of problems) {
    console.log(`${problem.instanceId}: not started, ${problem.reason}`);
  }

  for (const { id, unreadBots } of [{ id: 'no space', unreadBots: config.unreadBots }, ...config.instances]) {
    for (const [botId, { reason }] of Object.entries(unreadBots)) {
      console.log(`${id}: bot "${botId}" not loaded, kept in miolo.json as written; invalid settings: ${reason}`);
    }
  }

  const artifacts = makeArtifactService({
    dirOf: (instanceId) => instances.queries.runningWithLoose().find((space) => space.context.instanceId === instanceId)?.context.dataDir,
    saveDir: () => join(homedir(), 'Downloads'),
    showFile: systemShowFile,
  });

  const media = makeMediaService({
    dirOf: (instanceId) => instances.queries.runningWithLoose().find((space) => space.context.instanceId === instanceId)?.context.dataDir,
    botsOf: (instanceId) => instances.queries.bots(instanceId).map((bot) => ({ id: bot.id, name: bot.values.name })),
    saveDir: () => join(homedir(), 'Downloads'),
    showFile: systemShowFile,
  });

  const brain = makeBrainService({
    running: instances.queries.runningWithLoose,
    routines: async (bot) => bots.queries.routines(bot),
    look: () => instances.queries.brainLook(),
    notes: () => toolDeps.notes.queries.brain(),
  });

  const bookmarks = makeBookmarkService({
    dirOf: (instanceId) => instances.queries.runningWithLoose().find((space) => space.context.instanceId === instanceId)?.context.dataDir,
    onChanged: () => void brain.actions.refresh(),
  });

  const cards = makeCardService({
    running: instances.queries.running,
    problems: instances.queries.problems,
    disabled: instances.queries.disabled,
    place: instances.queries.place,
    peek: instances.queries.peek,
    bots: serviceCardBots(instances, () => bots),
    onRefreshed: async () => brain.actions.refresh(),
    refreshOf: instances.queries.refreshOf,
    onRound: async (space) => events.actions.check(space),
  });

  const settings = makeSettingsService({ instances, secrets });

  const signIn = makeSignInService({
    instances,
    secrets,
    onSignedIn: async (instanceId) => cards.actions.refresh().then(async () => cards.actions.round(instanceId, { isFresh: true })).then(() => undefined),
  });

  const accounts = await serviceAccounts(dataDir, { secrets, instances });

  const models = await makeModelService({ dataDir, usesPiLogins: () => instances.queries.piLogins() });

  const providers = makeProviderService({
    models,
    dataDir,
    openUrl: systemOpenUrl,
  });

  const { webSearch, judge, voice } = serviceKeyed(dataDir, models, { secrets, instances });

  const mcp = makeBotMcpService({
    credentials: {
      get: (serverUrl) => secrets.queries.get({ instanceId: '_mcp', key: createHash('sha256').update(serverUrl).digest('hex') }),
      set: (serverUrl, value) => secrets.actions.set({
        instanceId: '_mcp',
        key: createHash('sha256').update(serverUrl).digest('hex'),
        value,
      }),
    },
    openUrl: systemOpenUrl,
    client: (serverUrl) => accounts.queries.mcpClient(serverUrl),
    onAuthorized: async () => {
      await Promise.allSettled(instances.queries.allBots().map(async (target) => bots.actions.configure(target)));
    },
  });

  const browser = makeBrowserService();

  const bots = makeBotService({
    models,
    mcp,
    browser,
    webSearch,
    judge,
    ...serviceBotDirs(dataDir),
    all: () => instances.queries.allBots(),
    find: (params) => serviceBotFind(toolDeps, params),
    onBusy: ({ instanceId }) => cards.actions.botsChanged(instanceId),
    allowAlways: ({ toolNames, ...bot }) => {
      const values = instances.queries.botSettings(bot);

      instances.actions.botSettings({ ...bot, values: { ...values, alwaysAllow: [...new Set([...values.alwaysAllow, ...toolNames])] } });
      void bots.actions.configure(bot);
    },
    manage: serviceManage({
      instances,
      cards,
      brain,
      bots: () => bots,
      dataDir,
    }),
    spaces: serviceSpaces({
      instances,
      cards,
      brain,
      close: async (input) => bots.actions.close(input),
    }),
    accounts: accounts.queries,
    secrets: {
      source: {
        queries: {
          rules: async () => instances.queries.allSecrets().map(({ qualified, hosts }) => ({ name: qualified, hosts })),
          value: async ({ name }) => {
            const found = instances.queries.allSecrets().find((secret) => secret.qualified === name);

            return found ? secrets.queries.get({ instanceId: found.instanceId, key: found.key }) : null;
          },
        },
      },
      seen: async (bot) => {
        const visible = await Promise.all(instances.queries.secrets(bot).map(async (secret) => ({
          secret,
          stored: await secrets.queries.get({ instanceId: secret.instanceId, key: secret.key }) !== null,
        })));

        return visible.filter(({ stored }) => stored).map(({ secret: { name, qualified, hosts } }) => ({ name, qualified, hosts }));
      },
      save: async (params) => {
        await instances.actions.secretSave(params);
        await bots.actions.configure(params);
      },
    },
  });

  const terminals = makeTerminalService({ folderOf: instances.queries.folderOf });

  const toolDeps: ServiceToolsParams = {
    instances,
    artifacts,
    media,
    bookmarks,
    terminals,
    modules: moduleService,
    brain,
    notes: makeNoteService({ dataDir, onChanged: () => void brain.actions.refresh() }),
    later: { workflowTools: () => [] },
  };

  const system = makeSystemService({
    dataDir,
    version: servicePackage.parse(await Bun.file(SERVICE_PACKAGE).json()).version,
    entry: Bun.main,
    modules: () => [...instances.queries.modules().values()].map(({ definition }) => definition.name),
    browserHome: instances.queries.browserHome,
    setBrowserHome: instances.actions.browserHome,
    notices: instances.queries.notices,
    setNotices: instances.actions.notices,
    dock: instances.queries.dock,
    setDock: instances.actions.dock,
    quickNote: instances.queries.quickNote,
    setQuickNote: instances.actions.quickNote,
    customModules: () => ({ saved: instances.queries.customModules(), running: moduleService.queries.isCustomAllowed() }),
    setCustomModules: async (on) => {
      instances.actions.customModules(on);
      await moduleService.actions.allow(on);
    },
    storageSpaces: () => instances.queries.runningWithLoose().map((space) => ({
      instanceId: space.context.instanceId,
      dir: space.context.dataDir,
      bots: instances.queries.bots(space.context.instanceId).map((bot) => ({ id: bot.id, name: bot.values.name })),
    })),
    storageFiles: (instanceId) => media.queries.list({ instanceId }).map(({ id, name, botName, size }) => ({ instanceId, fileId: id, name, botName, size })),
    storageArtifactsBy: (instanceId, botName) => artifacts.queries.sizeBy({ instanceId, by: botName }),
  });

  moduleHooks.examples = instances.queries.moduleExamples;

  moduleHooks.allow = async () => {
    instances.actions.customModules(true);
    await moduleService.actions.allow(true);
  };

  moduleHooks.toolLate = (instanceId) => void cards.actions.round(instanceId, { isFresh: true });

  moduleHooks.changed = (id) => {
    instances.actions.start();
    void cards.actions.refresh(id);
  };

  const moduleRevive = serviceRevive({ dataDir, reload: async (id) => moduleService.actions.reload(id) });

  moduleHooks.broken = (dir, reason) => {
    const id = [...modules.values()].find((candidate) => candidate.dir === dir)?.definition.id;

    if (id) {
      modules.delete(id);
      broken.set(id, reason);
      moduleHooks.changed();
      moduleRevive(id, reason);
    }
  };

  const workflows = makeWorkflowService({
    dataDir,
    ask: async (params) => bots.actions.workflowAsk(params),
    newConversation: async (params) => (await bots.actions.newConversation(params)).id,
    botName: (target) => {
      const isThere = instances.queries.allBots().some((bot) => bot.instanceId === target.instanceId && bot.botId === target.botId);

      return isThere ? instances.queries.botSettings(target).name : null;
    },
    defaultModel: () => instances.queries.defaultModel(),
    decide: async (params) => modelDecide(models, params),
    nextRunAt: routineScheduleNextRunAt,
  });

  workflows.actions.start();

  const events = makeEventService({
    running: instances.queries.running,
    workflows: () => workflows.queries.list(),
    start: (workflowId, event) => workflows.actions.runEvent(workflowId, event),
  });

  toolDeps.later.workflowTools = () => workflows.queries.tools({ sources: () => events.queries.sources() });

  const token = randomBytes(32).toString('base64url');
  const { phone, hooks: phoneHooks } = servicePhone(dataDir);

  void cards.actions.refresh();
  await bots.actions.wake().then(() => serviceDraftsStart(instances, bots, cards));
  setInterval(() => void (serviceCheckoutGone() ? stop() : bots.actions.wake()), SERVICE_WAKE_MS);
  setInterval(() => void brain.actions.refresh(), SERVICE_BRAIN_REFRESH_MS);

  const archive = await serviceArchive({
    dataDir,
    instances,
    bots,
    secrets,
  });

  const rpc = serviceRpc({
    accounts,
    archive,
    artifacts,
    bookmarks,
    bots,
    browser,
    brain,
    cards,
    instances,
    media,
    modules: moduleService,
    notes: toolDeps.notes,
    phone,
    providers,
    settings,
    signIn,
    system,
    terminals,
    token,
    voice,
    webSearch,
    judge,
    workflows,
    events,
  });

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    idleTimeout: 0,
    maxRequestBodySize: SERVICE_REQUEST_MAX_BYTES,
    websocket: rpc.websocket,
    routes: {
      ...pages,
      '/modules/:id/:hash/:file': serviceFilesModule(moduleBuilds),
      '/notes/files/:noteId/:file': serviceNoteFiles(toolDeps.notes, (headers) => rpcAuthorized(headers, token, phone.queries.isDevice)),
      '/files/*': serviceFiles({
        instances,
        token,
        isDevice: phone.queries.isDevice,
      }),
      '/attachments/:attachmentId': serviceAttachments({
        bots,
        token,
        isDevice: phone.queries.isDevice,
      }),
      [PHONE_PAIR_PATH]: servicePhonePair(phone),
      '/health': (request) => new Response(null, { status: rpcAuthorized(request.headers, token, phone.queries.isDevice) ? 204 : 401 }),
      '/open': servicePhoneOpen(token, () => phoneHooks.port()),
    },
    fetch: (request, current) => rpc.handle(request, current),
  });

  const lock = { pid: process.pid, port: server.port ?? 0, token };

  phoneHooks.port = () => lock.port;
  phoneHooks.removed = rpc.closeDevice;
  void phone.actions.follow();
  setInterval(() => void phone.actions.follow(), SERVICE_PHONE_FOLLOW_MS);
  servicePush({ list: () => cards.queries.list(), send: async (notice) => phone.actions.pushSend(notice) });

  locks.actions.write(lock);
  locks.actions.release(lock);

  const stop = async () => {
    setTimeout(() => process.exit(0), SERVICE_STOP_MS);
    locks.actions.clear(lock);
    await server.stop(true);
    providers.actions.close();
    workflows.actions.close();
    events.actions.close();
    await bots.actions.closeAll();
    process.exit(0);
  };

  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
  console.log(`Miolo service running at ${lockUrl(lock.port)}, ${running.length} instance(s)`);
}
