import { BOT_NO_SPACE, BRAIN_LOOK_DEFAULT, dockSettings, MODULE_SHOWN_PARTS, noteQuickSettings, systemNotices, VOICE_KEY } from '@miolo/contracts';
import { instanceActionAccountUse } from './instance-action.account-use';
import { instanceActionAdd } from './instance-action.add';
import { instanceActionAdopt } from './instance-action.adopt';
import { instanceActionBotCreate } from './instance-action.bot-create';
import { instanceActionBotRemove } from './instance-action.bot-remove';
import { instanceActionBotSettings } from './instance-action.bot-settings';
import { instanceActionFolder } from './instance-action.folder';
import { instanceActionMcpShare } from './instance-action.mcp-share';
import { instanceActionPeek } from './instance-action.peek';
import { instanceActionPlace } from './instance-action.place';
import { instanceActionRefreshEvery } from './instance-action.refresh-every';
import { instanceActionRemove } from './instance-action.remove';
import { instanceActionResetPlaces } from './instance-action.reset-places';
import { instanceActionSecretSave } from './instance-action.secret-save';
import { instanceActionStart } from './instance-action.start';
import { instanceActionTrashDelete } from './instance-action.trash-delete';
import { instanceActionTrashPending } from './instance-action.trash-pending';
import { instanceActionTrashRestore } from './instance-action.trash-restore';
import { instanceActionTrashSweep } from './instance-action.trash-sweep';
import { instanceActionUpdate } from './instance-action.update';
import { instanceQueryBot } from './instance-query.bot';
import { instanceQueryModuleScope } from './instance-query.module-scope';
import { instanceQuerySecrets } from './instance-query.secrets';
import { instanceQueryTrash } from './instance-query.trash';
import { INSTANCE_REFRESH_EVENTS_MINUTES } from './instance.constants';
import { instanceAccount, instanceAccountIds, instanceAddProblem, instanceBotFind, instanceBotSecretKeys, instanceBotsOf, instanceFind, instanceNoSpace, instanceNoSpaceSave, instanceRunningOf, instanceSave, instanceSpaceSecretKeys } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type { BotTarget } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';

export function makeInstanceService(deps: InstanceTypes.InstanceServiceDeps) {
  return {
    actions: {
      start: () => {
        instanceActionTrashPending(deps);

        return instanceActionStart(deps);
      },
      add: (params: InstanceTypes.InstanceAddParams) => instanceActionAdd(deps, params),
      adopt: (params: InstanceTypes.InstanceAdoptParams) => instanceActionAdopt(deps, params),
      remove: async (params: InstanceTypes.InstanceRemoveParams) => instanceActionRemove(deps, params),
      trashRestore: async (params: ContractsTypes.TrashTarget) => instanceActionTrashRestore(deps, params),
      trashDelete: async (params: ContractsTypes.TrashTarget) => instanceActionTrashDelete(deps, params),
      trashSweep: async () => instanceActionTrashSweep(deps),
      setEnabled: ({ instanceId, enabled }: InstanceTypes.InstanceEnableParams) => instanceActionUpdate(deps, {
        instanceId,
        change: (instance) => ({ ...instance, enabled }),
      }),
      update: (params: InstanceTypes.InstanceUpdateParams) => instanceActionUpdate(deps, params),
      accountUse: (params: InstanceTypes.InstanceAccountUseParams) => instanceActionAccountUse(deps, params),
      rename: ({ instanceId, label }: ContractsTypes.InstanceRenameInput) => instanceActionUpdate(deps, {
        instanceId,
        change: (instance) => ({ ...instance, label }),
      }),
      colour: ({ instanceId, colour }: ContractsTypes.InstanceColourInput) => instanceActionUpdate(deps, {
        instanceId,
        change: ({ colour: _old, ...instance }) => (colour === null ? instance : { ...instance, colour }),
      }),
      tint: ({ instanceId, ...tint }: ContractsTypes.InstanceTintInput) => instanceActionUpdate(deps, {
        instanceId,
        change: (instance) => ({ ...instance, ...tint }),
      }),
      place: (params: InstanceTypes.InstancePlaceParams) => instanceActionPlace(deps, params),
      peek: (params: InstanceTypes.InstancePeekParams) => instanceActionPeek(deps, params),
      folder: (params: InstanceTypes.InstanceFolderParams) => instanceActionFolder(deps, params),
      refreshEvery: (params: ContractsTypes.InstanceRefreshInput) => instanceActionRefreshEvery(deps, params),
      resetPlaces: () => instanceActionResetPlaces(deps),
      botSettings: (params: InstanceTypes.InstanceBotSetParams) => instanceActionBotSettings(deps, params),
      botCreate: (params: InstanceTypes.InstanceBotCreateParams) => instanceActionBotCreate(deps, params),
      mcpShare: (params: InstanceTypes.InstanceMcpShareParams) => instanceActionMcpShare(deps, params),
      botPlace: ({ botId, place }: ContractsTypes.BotPlaceInput) => {
        instanceBotFind(deps, { instanceId: BOT_NO_SPACE, botId });
        instanceNoSpaceSave(deps, (bots) => ({ ...bots, [botId]: { ...bots[botId], place } }));
      },
      botRemove: async (params: InstanceTypes.InstanceBotRemoveParams) => instanceActionBotRemove(deps, params),
      secretSave: async (params: InstanceTypes.InstanceSecretSave) => instanceActionSecretSave(deps, params),
      botSecretRemove: async ({ name, ...params }: InstanceTypes.InstanceSecretTarget) => {
        const { bot } = instanceBotFind(deps, params);

        await deps.secrets.actions.set({
          instanceId: params.instanceId,
          key: `bot.${params.botId}.${name}`,
          value: null,
        });
        instanceActionBotSettings(deps, { ...params, values: { ...bot.values, secrets: bot.values.secrets.filter((secret) => secret.name !== name) } });
      },
      setDefaultModel: ({ model }: ContractsTypes.ProviderDefaultInput) => {
        const { defaultModel: _previous, ...config } = deps.state.config;

        instanceSave(deps, model ? { ...config, defaultModel: model } : config);
      },
      setBackgroundModel: ({ model }: ContractsTypes.ProviderDefaultInput) => {
        const { backgroundModel: _previous, ...config } = deps.state.config;

        instanceSave(deps, model ? { ...config, backgroundModel: model } : config);
      },
      setCloseMemory: ({ closeMemory }: ContractsTypes.ProviderCloseMemoryInput) => {
        instanceSave(deps, { ...deps.state.config, closeMemory });
      },
      welcomeStart: () => {
        if (deps.state.config.welcomeStartedAt === undefined) {
          instanceSave(deps, { ...deps.state.config, welcomeStartedAt: Date.now() });
        }
      },
      welcomeFinish: () => {
        instanceSave(deps, { ...deps.state.config, welcomedAt: Date.now() });
      },
      moduleExample: ({ id, on }: InstanceTypes.InstanceModuleExample) => {
        const others = deps.state.config.moduleExamples.filter((example) => example !== id);

        instanceSave(deps, { ...deps.state.config, moduleExamples: on ? [...others, id] : others });
      },
      addModuleDir: (dir: string) => {
        if (!deps.state.config.moduleDirs.includes(dir)) {
          instanceSave(deps, { ...deps.state.config, moduleDirs: [...deps.state.config.moduleDirs, dir] });
        }
      },
      removeModuleDir: (dir: string) => {
        instanceSave(deps, { ...deps.state.config, moduleDirs: deps.state.config.moduleDirs.filter((saved) => saved !== dir) });
      },
      customModules: (customModulesEnabled: boolean) => {
        instanceSave(deps, { ...deps.state.config, customModulesEnabled });
      },
      voiceDictation: (dictation: ContractsTypes.VoiceDictation) => {
        instanceSave(deps, { ...deps.state.config, voice: { key: VOICE_KEY, ...deps.state.config.voice, dictation } });
      },
      voiceSpeech: (speech: ContractsTypes.VoiceSpeech) => {
        instanceSave(deps, { ...deps.state.config, voice: { key: VOICE_KEY, ...deps.state.config.voice, speech } });
      },
      voiceKey: ({ key }: ContractsTypes.VoiceKeyInput) => {
        instanceSave(deps, { ...deps.state.config, voice: { ...deps.state.config.voice, key } });
      },
      webSearchSource: (source: ContractsTypes.WebSearchSource) => {
        instanceSave(deps, { ...deps.state.config, webSearch: { source } });
      },
      judgeSource: (source: ContractsTypes.JudgeSource | null) => {
        instanceSave(deps, { ...deps.state.config, judge: { rules: [], ...deps.state.config.judge, source } });
      },
      judgeRules: (rules: ContractsTypes.JudgeRule[]) => {
        instanceSave(deps, { ...deps.state.config, judge: { source: null, ...deps.state.config.judge, rules } });
      },
      piLogins: (piLogins: boolean) => {
        instanceSave(deps, { ...deps.state.config, piLogins });
      },
      browserHome: (browserHome: string) => {
        instanceSave(deps, { ...deps.state.config, browserHome });
      },
      botInstructions: (botInstructions: string) => {
        instanceSave(deps, { ...deps.state.config, botInstructions });
      },
      notices: (notices: ContractsTypes.SystemNotices) => {
        instanceSave(deps, { ...deps.state.config, notices });
      },
      dock: (change: ContractsTypes.DockChange) => {
        instanceSave(deps, { ...deps.state.config, dock: dockSettings.parse({ ...deps.state.config.dock, ...change }) });
      },
      quickNote: (change: ContractsTypes.NoteQuickChange) => {
        instanceSave(deps, { ...deps.state.config, quickNote: noteQuickSettings.parse({ ...deps.state.config.quickNote, ...change }) });
      },
      brainLook: (brainLook: ContractsTypes.BrainLook) => {
        instanceSave(deps, { ...deps.state.config, brainLook });
      },
    },
    queries: {
      running: () => deps.state.running,
      runningWithLoose: () => [...deps.state.running, instanceNoSpace(deps)],
      problems: () => deps.state.problems,
      trash: () => instanceQueryTrash(deps),
      secretTargets: () => [
        ...deps.state.config.instances.flatMap((instance) => instanceSpaceSecretKeys(deps, instance).map((key) => ({ instanceId: instance.id, key }))),
        ...Object.entries(deps.state.config.bots).flatMap(([botId, bot]) => (
          instanceBotSecretKeys(botId, bot).map((key) => ({ instanceId: BOT_NO_SPACE, key }))
        )),
      ],
      disabled: () => deps.state.config.instances.filter((instance) => !instance.enabled).map((instance) => ({
        instanceId: instance.id,
        module: instance.module,
        label: instance.label ?? deps.modules.get(instance.module)?.definition.name ?? instance.module,
      })),
      find: (instanceId: string) => instanceFind(deps, instanceId),
      account: async (params: InstanceTypes.InstanceAccountParams) => instanceAccount(deps, params),
      accountIds: (instanceId: string) => {
        const running = instanceRunningOf(deps, instanceId);

        return running ? instanceAccountIds(running) : [];
      },
      addProblem: (moduleId: string) => instanceAddProblem(deps, moduleId),
      bot: (params: InstanceTypes.InstanceBotParams) => instanceQueryBot(deps, params),
      moduleScope: (target: BotTarget) => instanceQueryModuleScope(deps, target),
      secrets: (params: InstanceTypes.InstanceBotParams) => instanceQuerySecrets(deps, params),
      storedSecrets: async (params: InstanceTypes.InstanceBotParams) => {
        const visible = await Promise.all(instanceQuerySecrets(deps, params).map(async (secret) => ({
          secret,
          stored: await deps.secrets.queries.get({ instanceId: secret.instanceId, key: secret.key }) !== null,
        })));

        return visible.filter(({ stored }) => stored).map(({ secret }) => secret);
      },
      allSecrets: () => [...deps.state.running, instanceNoSpace(deps)].flatMap((running) => instanceBotsOf(running).flatMap((bot) => (
        instanceQuerySecrets(deps, { instanceId: running.context.instanceId, botId: bot.id })
      ))),
      bots: (instanceId: string) => {
        const running = instanceRunningOf(deps, instanceId);

        return running ? instanceBotsOf(running) : [];
      },
      botPlace: ({ instanceId, botId }: InstanceTypes.InstanceBotParams) => (instanceId === BOT_NO_SPACE ? deps.state.config.bots[botId]?.place ?? null : null),
      allBots: () => [...deps.state.running, instanceNoSpace(deps)].flatMap((running) => instanceBotsOf(running).map((bot) => ({
        instanceId: running.context.instanceId,
        botId: bot.id,
      }))),
      botSettings: (params: InstanceTypes.InstanceBotParams) => {
        return instanceBotFind(deps, params).bot.values;
      },
      place: (instanceId: string) => deps.state.config.instances.find((instance) => instance.id === instanceId)?.place ?? null,
      refreshOf: (instanceId: string): number | null => {
        const module = instanceRunningOf(deps, instanceId)?.module;
        const suggested = module?.definition.refresh ?? (module?.events ? INSTANCE_REFRESH_EVENTS_MINUTES : null);

        if (suggested === null) {
          return null;
        }

        return deps.state.config.instances.find((instance) => instance.id === instanceId)?.refreshMinutes ?? suggested;
      },
      folderOf: (instanceId: string) => deps.state.config.instances.find((instance) => instance.id === instanceId)?.folder ?? null,
      peek: (instanceId: string) => {
        const found = deps.state.config.instances.find((instance) => instance.id === instanceId);

        return {
          peek: found?.peek ?? null,
          isPeekOn: found?.isPeekOn ?? false,
          folder: found?.folder ?? null,
          colour: found?.colour ?? null,
          tint: found?.tint ?? 'medium',
          isTintOn: found?.isTintOn ?? true,
        };
      },
      modules: () => deps.modules,
      moduleList: () => [...deps.modules.values()].filter(({ definition }) => definition.hidden !== true
        || deps.state.config.instances.some((instance) => instance.module === definition.id)).map(({ definition, bots, parts }) => ({
        id: definition.id,
        name: definition.name,
        description: definition.description ?? '',
        icon: definition.icon ?? null,
        example: definition.example ?? null,
        parts: MODULE_SHOWN_PARTS.filter((part) => parts.has(part)),
        single: definition.single ?? false,
        starter: definition.starter ?? false,
        bots: (bots ?? []).map((bot) => ({ ...bot, routines: bot.routines ?? [] })),
      })),
      moduleViews: () => [...deps.modules.values()].flatMap(({ definition, view }) => (view ? [{ id: definition.id, ...view }] : [])),
      defaultModel: () => deps.state.config.defaultModel ?? null,
      backgroundModel: () => deps.state.config.backgroundModel ?? null,
      closeMemory: () => deps.state.config.closeMemory ?? 'ask',
      browserHome: () => deps.state.config.browserHome ?? null,
      botInstructions: () => {
        const bots = [...deps.state.config.instances.flatMap((instance) => Object.values(instance.bots)), ...Object.values(deps.state.config.bots)];

        return { text: deps.state.config.botInstructions, used: bots.filter((bot) => bot.globalInstructions).length, total: bots.length };
      },
      brainLook: () => deps.state.config.brainLook ?? BRAIN_LOOK_DEFAULT,
      voice: () => deps.state.config.voice ?? { key: VOICE_KEY },
      webSearchSource: (): ContractsTypes.WebSearchSource => deps.state.config.webSearch?.source ?? 'model',
      judgeSource: (): ContractsTypes.JudgeSource | null => deps.state.config.judge?.source ?? null,
      judgeRules: (): ContractsTypes.JudgeRule[] => deps.state.config.judge?.rules ?? [],
      piLogins: () => deps.state.config.piLogins,
      notices: () => systemNotices.parse(deps.state.config.notices ?? {}),
      dock: () => dockSettings.parse(deps.state.config.dock ?? {}),
      quickNote: () => noteQuickSettings.parse(deps.state.config.quickNote ?? {}),
      customModules: () => deps.state.config.customModulesEnabled,
      moduleExamples: () => deps.state.config.moduleExamples,
      welcome: () => {
        const { instances, welcomedAt, welcomeStartedAt } = deps.state.config;
        return { show: welcomedAt === undefined && (instances.length === 0 || welcomeStartedAt !== undefined) };
      },
    },
  };
}

export type InstanceService = ReturnType<typeof makeInstanceService>;
