import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { createRegistry, defineExtension, Harness } from '@earendil-works/pi-durable';
import { openNodeSqliteStorage } from '@earendil-works/pi-durable/storage/sqlite/node';
import { createToolSearchExtension, TOOL_SEARCH_TOOL_NAME } from '@earendil-works/pi-durable/tool-search';
import { createEditTool, createReadTool, createWriteTool } from '@earendil-works/pi-durable/tools';
import { Errors } from '@miolo/errors';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { botAccountUseArgs, botCommandArgs, botPathArgs } from '../../types/bot.types';
import { browserToolClick, browserToolPress, browserToolType } from '../../types/browser-tool.types';
import { screenCaptureArgs } from '../../types/screen.types';
import { spaceManageArgs } from '../../types/space-manage.types';
import { attachmentToolsExtension } from '../attachment/attachment-tool.utils';
import { ATTACHMENT_SEND_TOOL } from '../attachment/attachment.constants';
import { backgroundToolDeps, backgroundToolRecover, backgroundToolsExtension } from '../background/background-tool.utils';
import { BACKGROUND_STOP_TOOL, BACKGROUND_TOOL } from '../background/background.constants';
import { botManageToolsExtension } from '../bot-manage/bot-manage-tool.utils';
import { botManageQuestions } from '../bot-manage/bot-manage.utils';
import { browserToolsExtension } from '../browser/browser-tool.utils';
import { BROWSER_SHOT_TOOL } from '../browser/browser.constants';
import { collaborationActionMigrate } from '../collaboration/collaboration-action.migrate';
import { makeCollaborationExtensionService } from '../collaboration/collaboration-extension.service';
import { computerToolsForBot } from '../computer/computer-tool.utils';
import { imageToolsExtension } from '../image/image-tool.utils';
import { IMAGE_TOOL } from '../image/image.constants';
import { memoryRecapAfterRun } from '../memory/memory-recap.utils';
import { memoryToolsExtension } from '../memory/memory-tool.utils';
import { modelCompaction } from '../model/model.utils';
import { makeQuestionExtensionService } from '../question/question-extension.service';
import { reactionToolsExtension } from '../reaction/reaction-tool.utils';
import { ROUTINE } from '../routine/routine.constants';
import { screenToolsExtension } from '../screen/screen-tool.utils';
import { SCREEN_CAPTURE_TOOL, SCREEN_LIST_TOOL } from '../screen/screen.constants';
import { screenName } from '../screen/screen.utils';
import { makeSecretProxyService } from '../secret-proxy/secret-proxy.service';
import { settingLinkToolsExtension } from '../setting-link/setting-link-tool.utils';
import { SETTING_LINK_TOOL } from '../setting-link/setting-link.constants';
import { spaceManageToolsExtension } from '../space-manage/space-manage-tool.utils';
import { makeSubagentExtensionService } from '../subagent/subagent-extension.service';
import { videoToolsExtension } from '../video/video-tool.utils';
import { VIDEO_TOOL } from '../video/video.constants';
import { webReadToolsExtension } from '../web-read/web-read-tool.utils';
import { WEB_READ_TOOL } from '../web-read/web-read.constants';
import { webSearchToolsExtension } from '../web-search/web-search-tool.utils';
import { WEB_SEARCH_TOOL } from '../web-search/web-search.constants';
import { botAccountExtension } from './bot-account.utils';
import { botActionClose } from './bot-action.close';
import { botAgent } from './bot-agent.utils';
import { botAlarm } from './bot-alarm.utils';
import { botBackgroundAfterRun, botBackgroundOpened, botBackgroundRoutineTask } from './bot-background.utils';
import { botChatToolsExtension } from './bot-chat-tool.utils';
import { botChat, botChatIsQuiet, botChatRun, botChatSameRun } from './bot-chat.utils';
import { botConversationIsOwners, botConversationIsThread, botConversationRecords } from './bot-conversation.utils';
import { botDraftsEnv, botDraftsPrepare } from './bot-drafts.utils';
import { botLookAfterRun } from './bot-look.utils';
import { botPermissionExtension } from './bot-permission.utils';
import { botPlansOpen } from './bot-plans.utils';
import { botQuestionHide, botQuestionShow } from './bot-question.utils';
import { botResourcesInstructions, botResourcesPlugins, botResourcesSkillsPrompt } from './bot-resources.utils';
import { botSecretExtension } from './bot-secret.utils';
import { BotShellEnv, botShellTool } from './bot-shell.utils';
import { botToolChatKey, botToolExtension, botToolKey } from './bot-tool.utils';
import { BOT_CODING_TOOLS, BOT_HARNESS, BOT_LOOK_TOOL, BOT_SHELL_TOOL, BOT_STORE, BOT_TOOLS_ALWAYS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export function botTarget(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): BotTypes.BotTarget {
  const target = deps.find(params);

  if (!target) {
    throw new Errors.NOT_FOUND({ resource: 'bot', resourceId: botToolKey(params) });
  }

  return target;
}

async function botStart(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget): Promise<BotTypes.BotOpen> {
  await mkdir(target.dir, { recursive: true, mode: 0o700 });
  await botDraftsPrepare(target.dir);

  const proxy = makeSecretProxyService({
    folder: join(target.dir, 'secret-proxy'),
    source: {
      queries: {
        rules: async () => (await deps.secrets.seen(target)).map(({ qualified, hosts }) => ({ name: qualified, hosts })),
        value: async ({ name }) => (await deps.secrets.seen(target)).some(({ qualified }) => qualified === name)
          ? deps.secrets.source.queries.value({ name })
          : null,
      },
    },
  });

  const storage = await openNodeSqliteStorage(join(target.dir, BOT_STORE));

  const registry = createRegistry();
  const routineTask = botBackgroundRoutineTask(deps, target);

  registry.install(defineExtension({ name: ROUTINE.tasks, tasks: [routineTask] }));

  const harness = await Harness.open(storage, {
    models: deps.models.models,
    registry,
    env: ({ cwd = '.' }) => new BotShellEnv({ cwd: resolve(target.dir, cwd), shellEnv: botDraftsEnv(target.dir, deps.cacheDir) }),
    ...BOT_HARNESS,
  }, BACKGROUND_CONTEXT)
    .catch(async (error: unknown) => {
      await storage.close(BACKGROUND_CONTEXT);
      throw error;
    });

  const root = await harness.root(BACKGROUND_CONTEXT);
  const { routines, routineTools, todos, todoTools, todoPrompt } = botPlansOpen(harness, routineTask, target);
  const chats = new Map<number, Promise<BotTypes.BotChatOpen>>();
  const agent: BotTypes.BotOpen['agent'] = { change: null };
  const key = botToolKey(target);

  try {
    const others = (await botConversationRecords(harness)).filter((record) => record.id !== root.id);

    [root, ...await Promise.all(others.map(async ({ id }) => harness.conversation(id, BACKGROUND_CONTEXT)))].forEach((conversation) => {
      if (conversation) {
        chats.set(conversation.id, botChatStart(deps, target, conversation));
      }
    });

    const open = {
      harness, storage, registry, conversation: root, root, chats, agent, routines, routineTools, todos, todoTools, todoPrompt, proxy,
    };

    if (target.model ?? target.fallback) {
      await botApply(deps, target, open);
    }

    const alarm = botAlarm(deps.alarm, key, harness, routines, root.id);
    const alarmObservation = harness.observeCommits({ advance: alarm.schedule, end: () => undefined });

    alarm.schedule();
    harness.resume();
    void botBackgroundOpened(deps, target, harness);
    void harness.commit(async (tx) => collaborationActionMigrate(tx), BACKGROUND_CONTEXT).catch(() => undefined);
    const recovering = backgroundToolDeps(key, target.dir, botDraftsEnv(target.dir, deps.cacheDir), open);

    void backgroundToolRecover(recovering, [root.id, ...others.map(({ id }) => id)]).catch(() => undefined);

    return {
      ...open,
      stopWatching: async () => {
        alarmObservation.detach();
        alarm.cancel();
        await Promise.all([...chats.values()].map(async (opening) => (await opening.catch(() => undefined))?.stop()));
      },
    };
  } catch (error) {
    await Promise.allSettled([...chats.values()].map(async (opening) => (await opening).stop()));
    await Promise.allSettled([harness.close(BACKGROUND_CONTEXT), proxy.actions.stop()]);
    await deps.mcp.actions.close(target);
    throw error;
  }
}

async function botChatStart(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  conversation: PiDurableTypes.Conversation,
): Promise<BotTypes.BotChatOpen> {
  const watch = await conversation.watch(BACKGROUND_CONTEXT);
  const key = botToolChatKey(target, conversation.id);

  let run = botChatRun(watch.value);

  const botTrack = (view: PiDurableTypes.ConversationView) => {
    const busy = botChat(view, null).busy;
    const current = botChatRun(view);

    if (run !== undefined && !botChatSameRun(run, current)) {
      void memoryRecapAfterRun(deps, deps.find(target) ?? target, { conversation }, view).catch(() => undefined);
      void botBackgroundAfterRun(deps, target, conversation);
      void botLookAfterRun(deps.find(target) ?? target, conversation, view).catch(() => undefined);
    }

    run = current;

    if (busy !== deps.busy.has(key)) {
      if (busy) {
        deps.busy.add(key);
      } else {
        deps.busy.delete(key);
        deps.answeredAt.set(botToolKey(target), botChatIsQuiet(view) ? deps.answeredAt.get(botToolKey(target)) ?? 0 : Date.now());
      }

      deps.onBusy(target);
    }
  };

  botTrack(watch.value);
  watch.start(async (call) => {
    if (call.kind === 'value') {
      botTrack(call.value);
    }
  });

  return {
    conversation,
    stop: async () => {
      await watch.stop();
      deps.busy.delete(key);
    },
  };
}

export async function botChatOpen(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: BotTypes.BotOpen,
  conversationId: number,
): Promise<BotTypes.BotChatOpen> {
  const known = open.chats.get(conversationId);

  if (known) {
    return known;
  }

  const opening = (async () => {
    // SAFETY: the id comes from the page and is checked against the bot's own conversation list just below.
    const id = conversationId as PiDurableTypes.ConversationId;

    const isChat = await open.harness.commit(async (tx) => await botConversationIsOwners(tx, id) || botConversationIsThread(tx, id), BACKGROUND_CONTEXT);

    const conversation = isChat ? await open.harness.conversation(id, BACKGROUND_CONTEXT) : undefined;

    if (!conversation) {
      throw new Errors.NOT_FOUND({ resource: 'conversation', resourceId: conversationId });
    }

    if (open.agent.change) {
      await conversation.configure(open.agent.change, BACKGROUND_CONTEXT);
    }

    return botChatStart(deps, target, conversation);
  })();

  open.chats.set(conversationId, opening);
  opening.catch(() => open.chats.delete(conversationId));

  return opening;
}

export async function botOpen(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotTypes.BotOpen> {
  const target = botTarget(deps, params);
  const key = botToolKey(target);
  const existing = deps.open.get(key);
  const opening = existing ?? botStart(deps, target);

  if (!existing) {
    deps.open.set(key, opening);
    opening.catch(() => deps.open.delete(key));
  }

  const open = await opening;

  if (params.conversationId === undefined || params.conversationId === open.root.id) {
    return open;
  }

  const { conversation } = await botChatOpen(deps, target, open, params.conversationId);

  return { ...open, conversation };
}

export async function botConfigure(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotTypes.BotOpen> {
  const target = botTarget(deps, params);
  const open = await botOpen(deps, params);

  try {
    await botApply(deps, target, open);
  } catch (error) {
    await botActionClose(deps, params);
    throw error;
  }

  return open;
}

async function botApply(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: Pick<BotTypes.BotOpen, 'harness' | 'registry' | 'root' | 'chats' | 'agent' | 'routineTools' | 'todoTools' | 'todoPrompt' | 'proxy'>,
) {
  const cardTools = botToolExtension(target);
  const plugins = await botResourcesPlugins(target);
  const instructions = await botResourcesInstructions(target);
  const skillsPrompt = botResourcesSkillsPrompt(target);
  const mcpTools = await deps.mcp.actions.prepare(target);
  const mcpExtension = defineExtension({ name: 'bot.mcp', tools: mcpTools });

  const codingTools = defineExtension({
    name: BOT_CODING_TOOLS,
    tools: [createReadTool(), createWriteTool(), createEditTool(), botShellTool({
      prepare: async (execution) => {
        const seen = await deps.secrets.seen(target);

        if (seen.length > 0) {
          await open.proxy.actions.start();
          Object.assign(execution.env, open.proxy.queries.env({ seen }));
        }
      },
    })],
  });

  const secretTools = botSecretExtension(deps, target, () => open.harness);
  const accountTools = botAccountExtension(deps, target, () => open.harness);
  const backgroundTools = backgroundToolsExtension(backgroundToolDeps(botToolKey(target), target.dir, botDraftsEnv(target.dir, deps.cacheDir), open));
  const questionTools = makeQuestionExtensionService(deps, target);
  const chatTools = botChatToolsExtension(target);
  const attachmentTools = attachmentToolsExtension(target.dir, target.botId);
  const reactionTools = reactionToolsExtension(() => deps.chatEvents.dispatchEvent(new Event(botToolKey(target))));
  const settingLinkTools = settingLinkToolsExtension();

  const collaborationTools = makeCollaborationExtensionService({
    bots: deps,
    target,
    open: () => ({ conversation: open.root }),
    harness: async (params) => (await botOpen(deps, params)).harness,
  });

  const { extension: subagentTools } = makeSubagentExtensionService();
  const manageTools = botManageToolsExtension(deps, target);
  const spaceTools = target.managesSpaces ? [spaceManageToolsExtension(deps.spaces)] : [];

  const browserTools = target.browser ? [browserToolsExtension({
    browser: deps.browser,
    dir: target.dir,
    instanceId: target.instanceId,
    botId: target.botId,
    botName: target.name,
    ask: (shown) => botQuestionShow(deps, target, shown),
    hide: (questionId) => botQuestionHide(deps, target, questionId),
  })] : [];

  const webSearchTools = webSearchToolsExtension({ ...deps, target });
  const webReadTools = webReadToolsExtension({ ...deps, target });
  const videoTools = videoToolsExtension({ runtimesDir: deps.runtimesDir, dir: target.dir });
  const screenTools = screenToolsExtension({ dir: target.dir, botId: target.botId });
  const computer = await computerToolsForBot(deps.runtimesDir, target);

  const imageTools = imageToolsExtension({
    models: deps.models,
    dir: target.dir,
    botId: target.botId,
    choice: target.images,
  });

  const readOnly = new Set([
    'read', 'bot_history', 'bot_search', 'bot_react', 'bot_routine_list', 'bot_secret', 'account_list', 'account_connect', 'bot_question', 'bot_list', 'bot_threads', 'bot_read', 'bot_get', 'bot_catalog', 'activity_list', TOOL_SEARCH_TOOL_NAME, 'bot_model_list', 'space_types', 'space_list',
    'browser_open', 'browser_read', BROWSER_SHOT_TOOL, 'browser_back', 'browser_tabs', 'browser_close_tab', 'browser_takeover', 'memory_search', SETTING_LINK_TOOL, WEB_SEARCH_TOOL, WEB_READ_TOOL, VIDEO_TOOL, SCREEN_LIST_TOOL,
    ...target.tools.filter((tool) => !tool.writes).map((tool) => tool.name),
    ...computer.readOnly,
  ]);

  const memoryTools = target.memory ? [memoryToolsExtension(target)] : [];

  const registrations = [
    cardTools, codingTools, backgroundTools, open.routineTools, open.todoTools, secretTools, accountTools, ...memoryTools,
    questionTools, chatTools, attachmentTools, reactionTools, settingLinkTools, collaborationTools, subagentTools, manageTools, ...browserTools, webSearchTools,
    webReadTools, videoTools, screenTools, imageTools, ...computer.extensions,
    ...spaceTools,
    mcpExtension, ...plugins,
  ]
    .flatMap((extension) => extension.tools ?? []);

  const permissions = botPermissionExtension(deps, target, {
    harness: () => open.harness,
    readOnly,
    own: new Set([
      'bot_question', 'bot_react', 'bot_ask', 'bot_message', 'bot_notify_owner', 'bot_subagent', 'bot_subagent_stop', 'bot_routine_create', 'bot_routine_update', 'bot_routine_run',
      'bot_routine_remove', 'bot_todo_create', 'bot_todo_update', 'bot_todo_remove', ATTACHMENT_SEND_TOOL, IMAGE_TOOL, BACKGROUND_STOP_TOOL,
      'memory_remember', 'memory_forget', 'space_remember', 'space_forget', 'brain_look',
      ...target.tools.filter((tool) => tool.isOwn).map((tool) => tool.name),
    ]),
    alwaysAsk: new Set(['bot_create', 'bot_update', 'bot_delete', 'bot_swap_models', 'space_add', 'space_update', 'module_allow', 'workflow_create', 'workflow_update', SCREEN_CAPTURE_TOOL]),
    questions: new Map([
      [BOT_SHELL_TOOL, (args: BotTypes.BotToolArgs) => `Run this command? ${botCommandArgs.parse(args).command}`],
      [BACKGROUND_TOOL, (args: BotTypes.BotToolArgs) => `Run this command in the background? ${botCommandArgs.parse(args).command}`],
      ['write', (args: BotTypes.BotToolArgs) => `Write the file ${botPathArgs.parse(args).path}?`],
      ['edit', (args: BotTypes.BotToolArgs) => `Edit the file ${botPathArgs.parse(args).path}?`],
      ...botManageQuestions(deps),
      ['account_use', (args: BotTypes.BotToolArgs) => {
        const { spaceId, accountId } = botAccountUseArgs.parse(args);

        return `Let the space ${spaceId} read ${deps.accounts.list().find((item) => item.id === accountId)?.account ?? accountId}?`;
      }],
      ['space_add', (args: BotTypes.BotToolArgs) => `Add the space "${spaceManageArgs.parse(args).label ?? ''}" (${spaceManageArgs.parse(args).module ?? ''})?`],
      ['space_update', (args: BotTypes.BotToolArgs) => `Change the space ${spaceManageArgs.parse(args).spaceId ?? ''}? ${JSON.stringify(args)}`],
      ...computer.questions,
      [SCREEN_CAPTURE_TOOL, (args: BotTypes.BotToolArgs) => `${target.name} wants to see ${screenName(screenCaptureArgs.parse(args))}.`],
      ['browser_click', (args: BotTypes.BotToolArgs) => `Click element ${browserToolClick.parse(args).ref} in the browser?`],
      ['browser_type', (args: BotTypes.BotToolArgs) => `Type "${browserToolType.parse(args).text}" into field ${browserToolType.parse(args).ref} in the browser?`],
      ['browser_press', (args: BotTypes.BotToolArgs) => `Press ${browserToolPress.parse(args).key} in the browser?`],
      ...target.tools.map((tool): [string, (args: BotTypes.BotToolArgs) => string | Promise<string>] => [tool.name, tool.ask]),
    ]),
  });

  const always = new Set([
    ...BOT_TOOLS_ALWAYS,
    BOT_SHELL_TOOL,
    ...target.spaceTools,
    ...registrations.map((tool) => tool.name).filter((name) => (target.managesSpaces && (name.startsWith('space_') || ['bot_get', 'bot_create', 'bot_update', 'bot_delete'].includes(name)))
      || (target.buildsModules !== 'off' && (name.startsWith('module_') || name.startsWith('artifact_') || name === BOT_LOOK_TOOL))),
  ]);

  const botOffered = (extension: PiDurableTypes.Extension): PiDurableTypes.Extension => (target.permission === 'read-only' || !extension.tools ? extension : {
    ...extension,
    tools: extension.tools.map((tool) => (always.has(tool.name) ? tool : { ...tool, deferred: true as const })),
  });

  const extensions = [
    ...[
      cardTools, codingTools, backgroundTools, open.routineTools, open.todoTools, open.todoPrompt, ...memoryTools,
      secretTools, accountTools, questionTools, chatTools, attachmentTools, reactionTools, settingLinkTools, collaborationTools, subagentTools, manageTools,
      ...browserTools,
      webSearchTools, webReadTools, videoTools, screenTools, imageTools, ...computer.extensions, ...spaceTools, mcpExtension, ...plugins,
    ].map(botOffered),
    createToolSearchExtension(), permissions,
  ];

  extensions.forEach((extension) => open.registry.install(extension));
  const readOnlyTools = registrations.filter((tool) => readOnly.has(tool.name));

  const change = botAgent(target, extensions, readOnlyTools, instructions, [skillsPrompt, computer.prompt], modelCompaction(deps.models.runtime, target));

  open.agent.change = change;

  const chats = await Promise.allSettled(open.chats.values());

  await Promise.all(chats.flatMap((chat) => (chat.status === 'fulfilled' ? [chat.value.conversation.configure(change, BACKGROUND_CONTEXT)] : [])));
}
