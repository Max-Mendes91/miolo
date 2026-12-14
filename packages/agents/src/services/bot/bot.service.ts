import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { makeAlarmService } from '../alarm/alarm.service';
import { attachmentQueryFile } from '../attachment/attachment-query.file';
import { attachmentQueryRead } from '../attachment/attachment-query.read';
import { backgroundStop } from '../background/background.utils';
import { browserActionContinue } from '../browser/browser-action.continue';
import { computerOpenSettings, computerStatus, computerStop } from '../computer/computer.utils';
import { outsideActionSend } from '../outside/outside-action.send';
import { outsideQueryRead } from '../outside/outside-query.read';
import { outsideQueryWait } from '../outside/outside-query.wait';
import { pinSet } from '../pin/pin.utils';
import { questionActionAnswer } from '../question/question-action.answer';
import { reactionActionSet } from '../reaction/reaction-action.set';
import { skillList } from '../skill/skill.utils';
import { botActionAccount } from './bot-action.account';
import { botActionAnswer } from './bot-action.answer';
import { botActionCancelWait } from './bot-action.cancel-wait';
import { botActionClearHistory } from './bot-action.clear-history';
import { botActionClose } from './bot-action.close';
import { botActionCloseReview } from './bot-action.close-review';
import { botActionCommand } from './bot-action.command';
import { botActionDeleteConversation } from './bot-action.delete-conversation';
import { botActionDeleteMessage } from './bot-action.delete-message';
import { botActionDraftsClean } from './bot-action.drafts-clean';
import { botActionDraftsRound } from './bot-action.drafts-round';
import { botActionDraftsSeen } from './bot-action.drafts-seen';
import { botActionFork } from './bot-action.fork';
import { botActionLearnSkill } from './bot-action.learn-skill';
import { botActionMoveConversations } from './bot-action.move-conversations';
import { botActionNewConversation } from './bot-action.new-conversation';
import { botActionQueue } from './bot-action.queue';
import { botActionRenameConversation } from './bot-action.rename-conversation';
import { botActionSecret } from './bot-action.secret';
import { botActionSend } from './bot-action.send';
import { botActionSkillDelete } from './bot-action.skill-delete';
import { botActionSkillSave } from './bot-action.skill-save';
import { botActionStop } from './bot-action.stop';
import { botActionSubagentStop } from './bot-action.subagent-stop';
import { botActionTalkStop } from './bot-action.talk-stop';
import { botActionWorkflowAsk } from './bot-action.workflow-ask';
import { botConversationList } from './bot-conversation.utils';
import { botPlansRead, botPlansWrite } from './bot-plans.utils';
import { botQueryConversations } from './bot-query.conversations';
import { botQueryDrafts } from './bot-query.drafts';
import { botQueryHistory } from './bot-query.history';
import { botQueryProviderSpend } from './bot-query.provider-spend';
import { botQuerySkillCatalog } from './bot-query.skill-catalog';
import { botQueryStorage } from './bot-query.storage';
import { botQuerySubagentChat } from './bot-query.subagent-chat';
import { botQuerySubagents } from './bot-query.subagents';
import { botQueryTrace } from './bot-query.trace';
import { botQueryUsage } from './bot-query.usage';
import { botQueryWaits } from './bot-query.waits';
import { botQueryWatch } from './bot-query.watch';
import { botQuestionFind } from './bot-question.utils';
import { botResourcesSharedSkills } from './bot-resources.utils';
import { botTalkStoreList } from './bot-talk-store.utils';
import { botTalkRead, botTalkWatch } from './bot-talk.utils';
import { botThreadChange, botThreadList, botThreadSummary } from './bot-thread.utils';
import { botToolBusy, botToolKey } from './bot-tool.utils';
import { botConfigure, botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as OutsideTypes from '../../types/outside.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { RoutineCreateInput, RoutineTarget, RoutineUpdateInput } from '@miolo/contracts';
import type * as ContractsTypes from '@miolo/contracts';

export function makeBotService(params: BotTypes.BotServiceParams) {
  const alarm = makeAlarmService();

  const deps: BotTypes.BotServiceDeps = {
    ...params,
    alarm,
    open: new Map(),
    busy: new Set(),
    answeredAt: new Map(),
    questions: new Map(),
    building: new Map(),
    buildingSpaces: new Map(),
    mocked: new Map(),
    chatEvents: new EventTarget(),
    talks: new Map(),
    outside: new Map(),
    outsideCreating: new Map(),
    heavyDrafts: new Map(),
    providerSpend: { next: 0, value: new Map() },
    reconfigure: async (target) => {
      await botConfigure(deps, target);
    },
  };

  const stopAlarm = alarm.listen(({ key }) => {
    const opening = deps.open.get(key);

    void opening?.then(({ harness }) => harness.resume());
  });

  return {
    actions: {
      mcpSignIn: (input: BotTypes.BotMcpAuthParams) => deps.mcp.actions.signIn(botTarget(deps, input), input.name),
      mcpSignInCancel: (input: BotTypes.BotMcpAuthParams) => deps.mcp.actions.signInCancel(botTarget(deps, input), input.name),
      mcpAdd: async (input: ContractsTypes.BotMcpAddInput) => deps.mcp.actions.add(input),
      mcpTest: async (input: BotTypes.BotMcpAuthParams) => deps.mcp.actions.test(botTarget(deps, input), input.name),
      send: async (input: BotTypes.BotSendParams) => botActionSend(deps, input),
      outsideSend: async (input: OutsideTypes.OutsideSendParams) => outsideActionSend(deps, input),
      stop: async (input: BotTypes.BotTargetParams) => botActionStop(deps, input),
      queue: async (input: BotTypes.BotQueueParams) => botActionQueue(deps, input),
      clearHistory: async (input: BotTypes.BotTargetParams) => botActionClearHistory(deps, input),
      draftsClean: async (input: BotTypes.BotTargetParams) => botActionDraftsClean(deps, input),
      draftsSeen: async (input: BotTypes.BotTargetParams) => botActionDraftsSeen(deps, input),
      draftsRound: async () => botActionDraftsRound(deps),
      restorePlans: async ({ plans, ...target }: BotTypes.BotPlansRestoreParams) => {
        await botPlansWrite(await botOpen(deps, target), target, plans);
      },
      command: async (input: BotTypes.BotCommandParams) => botActionCommand(deps, input),
      subagentStop: async (input: BotTypes.BotSubagentParams) => botActionSubagentStop(deps, input),
      cancelWait: async (input: BotTypes.BotWaitCancelParams) => botActionCancelWait(deps, input),
      talkStop: async (input: ContractsTypes.BotTalkStopInput) => botActionTalkStop(deps, input),
      renameThread: async (input: ContractsTypes.BotThreadRenameInput) => botThreadChange(deps, input, { name: input.name }),
      archiveThread: async (input: ContractsTypes.BotThreadTarget) => botThreadChange(deps, input, { archivedAt: Date.now() }),
      restoreThread: async (input: ContractsTypes.BotThreadTarget) => botThreadChange(deps, input, { archivedAt: null, lastAt: Date.now() }),
      threadSummary: async (input: ContractsTypes.BotThreadTarget) => botThreadSummary(deps, input),
      backgroundStop: async ({ id, ...input }: ContractsTypes.BotBackgroundStopInput) => {
        backgroundStop(`${botToolKey(input)}/${id}`);
      },
      newConversation: async (input: BotTypes.BotNewConversationParams) => botActionNewConversation(deps, input),
      fork: async (input: BotTypes.BotForkParams) => botActionFork(deps, input),
      moveConversations: async (input: BotTypes.BotMoveConversationsParams) => botActionMoveConversations(deps, input),
      renameConversation: async (input: BotTypes.BotRenameConversationParams) => botActionRenameConversation(deps, input),
      deleteConversation: async (input: BotTypes.BotDeleteConversationParams) => botActionDeleteConversation(deps, input),
      closeReview: async (input: BotTypes.BotCloseReviewParams) => botActionCloseReview(deps, input),
      answer: async (input: BotTypes.BotAnswerParams) => botActionAnswer(deps, input),
      reply: async ({ questionId, choices, other, ...target }: BotTypes.BotQuestionReplyParams) => {
        const question = botQuestionFind(deps, target, questionId);

        if (question?.kind !== 'question' && question?.kind !== 'takeover') {
          throw new Errors.NOT_FOUND({ resource: 'question', resourceId: questionId });
        }

        const { harness, conversation } = await botOpen(deps, target);

        if (question.kind === 'takeover') {
          await browserActionContinue({
            harness,
            conversationId: conversation.id,
            questionId,
          });

          return;
        }

        await questionActionAnswer({
          harness,
          conversationId: conversation.id,
          questionId,
          choices,
          other,
        });
      },
      react: async ({ entryId, emoji, isPresent, ...target }: ContractsTypes.BotReactionInput) => {
        const { harness, conversation } = await botOpen(deps, target);

        await reactionActionSet({ harness }, {
          conversationId: conversation.id,
          entryId,
          emoji,
          isPresent,
          context: BACKGROUND_CONTEXT,
        });
        deps.chatEvents.dispatchEvent(new Event(botToolKey(target)));
      },
      learnSkill: async (input: ContractsTypes.BotLearnSkillInput) => botActionLearnSkill(deps, input),
      skillSave: async (input: ContractsTypes.BotSkillSaveInput) => botActionSkillSave(deps, input),
      computerSettings: ({ pane }: ContractsTypes.BotComputerSettingsInput) => computerOpenSettings(pane),
      skillDelete: async (input: ContractsTypes.BotSkillDeleteInput) => botActionSkillDelete(deps, input),
      deleteMessage: async (input: ContractsTypes.BotDeleteMessageInput) => botActionDeleteMessage(deps, input),
      pin: async ({ entryId, isPinned, ...target }: ContractsTypes.BotPinInput) => {
        const { harness, conversation } = await botOpen(deps, target);

        await harness.commit(async (tx) => pinSet(tx, {
          conversationId: conversation.id,
          entryId,
          isPinned,
        }), BACKGROUND_CONTEXT);
        deps.chatEvents.dispatchEvent(new Event(botToolKey(target)));
      },
      secret: async (input: BotTypes.BotSecretAnswerParams) => botActionSecret(deps, input),
      account: async (input: BotTypes.BotAccountAnswerParams) => botActionAccount(deps, input),
      workflowAsk: async (input: BotTypes.BotWorkflowAskParams) => botActionWorkflowAsk(deps, input),
      secretSave: async (input: BotTypes.BotSecretSave) => deps.secrets.save(input),
      routineCreate: async ({ instanceId, botId, ...input }: RoutineCreateInput) => {
        const { conversation, routines } = await botOpen(deps, { instanceId, botId });

        return routines.actions.create({
          instanceId,
          botId,
          ...input,
          conversationId: conversation.id,
          createdBy: 'owner',
        }, BACKGROUND_CONTEXT);
      },
      routineUpdate: async ({ instanceId, botId, ...input }: RoutineUpdateInput) => {
        const { conversation, routines } = await botOpen(deps, { instanceId, botId });

        return routines.actions.update({
          instanceId,
          botId,
          ...input,
          conversationId: conversation.id,
        }, BACKGROUND_CONTEXT);
      },
      routineRun: async ({ instanceId, botId, routineId }: RoutineTarget) => {
        const { conversation, routines } = await botOpen(deps, { instanceId, botId });

        return routines.actions.run({
          instanceId,
          botId,
          routineId,
          conversationId: conversation.id,
        }, BACKGROUND_CONTEXT);
      },
      routineRemove: async ({ instanceId, botId, routineId }: RoutineTarget) => {
        const { conversation, routines } = await botOpen(deps, { instanceId, botId });

        await routines.actions.remove({
          instanceId,
          botId,
          routineId,
          conversationId: conversation.id,
        }, BACKGROUND_CONTEXT);
      },
      todoCreate: async ({ title, ...target }: ContractsTypes.TodoCreateInput) => {
        const { conversation, todos } = await botOpen(deps, target);
        return todos.actions.create({
          conversationId: conversation.id,
          title,
          createdBy: 'owner',
        }, BACKGROUND_CONTEXT);
      },
      todoUpdate: async ({ instanceId, botId, conversationId, ...input }: ContractsTypes.TodoUpdateInput) => {
        const { conversation, todos } = await botOpen(deps, {
          instanceId,
          botId,
          conversationId,
        });

        return todos.actions.update({ ...input, conversationId: conversation.id }, BACKGROUND_CONTEXT);
      },
      todoReorder: async ({ todoIds, ...target }: ContractsTypes.TodoReorderInput) => {
        const { conversation, todos } = await botOpen(deps, target);
        return todos.actions.reorder({ conversationId: conversation.id, todoIds }, BACKGROUND_CONTEXT);
      },
      todoRemove: async ({ todoId, ...target }: ContractsTypes.TodoTarget) => {
        const { conversation, todos } = await botOpen(deps, target);
        await todos.actions.remove({ conversationId: conversation.id, todoId }, BACKGROUND_CONTEXT);
      },
      configure: async (input: BotTypes.BotTargetParams) => {
        const target = deps.find(input);

        if (target && deps.open.has(botToolKey(input)) && (target.model ?? target.fallback)) {
          await botConfigure(deps, input);
        }
      },
      wake: async () => {
        await Promise.all(deps.all().map(async (target) => botOpen(deps, target).catch(() => undefined)));
      },
      close: async (input: BotTypes.BotCloseParams) => botActionClose(deps, input),
      closeAll: async () => {
        const instanceIds = new Set([...deps.open.keys()].map((key) => key.split('/')[0] ?? key));

        await Promise.all([...instanceIds].map(async (instanceId) => botActionClose(deps, { instanceId })));
        await deps.mcp.actions.closeAll();
        await computerStop();
        stopAlarm();
        alarm.close();
      },
    },
    queries: {
      subagents: async (input: BotTypes.BotTargetParams) => botQuerySubagents(deps, input),
      waits: async (input: BotTypes.BotTargetParams) => botQueryWaits(deps, input),
      conversations: async (input: BotTypes.BotTargetParams) => botQueryConversations(deps, input),
      threads: async (input: BotTypes.BotTargetParams) => botThreadList(deps, input, await botOpen(deps, input)),
      subagentChat: async (input: BotTypes.BotSubagentParams) => botQuerySubagentChat(deps, input),
      skills: () => botResourcesSharedSkills(),
      learnedSkills: (input: BotTypes.BotTargetParams) => skillList(botTarget(deps, input).dir),
      skillCatalog: (input: BotTypes.BotTargetParams) => botQuerySkillCatalog(deps, input),
      computerStatus: async (input: BotTypes.BotTargetParams) => computerStatus(botTarget(deps, input).computer),
      mcpShared: () => deps.mcp.queries.shared(),
      mcpCatalog: (input: BotTypes.BotTargetParams) => deps.mcp.queries.catalog(botTarget(deps, input)),
      mcpAuthStatus: (input: BotTypes.BotMcpAuthParams) => deps.mcp.queries.authStatus(botTarget(deps, input), input.name),
      attachment: async ({ attachmentId, ...targetParams }: ContractsTypes.BotAttachmentTarget) => {
        const target = botTarget(deps, targetParams);
        const open = await botOpen(deps, targetParams);

        return attachmentQueryRead({
          target,
          open,
          attachmentId,
        });
      },
      attachmentFile: async ({ attachmentId, ...targetParams }: ContractsTypes.BotAttachmentTarget) => {
        const target = botTarget(deps, targetParams);
        const open = await botOpen(deps, targetParams);

        return attachmentQueryFile({
          target,
          open,
          attachmentId,
        });
      },
      usage: async (input: ContractsTypes.UsageInput) => botQueryUsage(deps, input),
      providerSpend: () => botQueryProviderSpend(deps),
      history: async (input: BotTypes.BotTargetParams) => botQueryHistory(deps, input),
      storage: async (input: BotTypes.BotTargetParams) => botQueryStorage(deps, input),
      drafts: async (input: BotTypes.BotTargetParams) => botQueryDrafts(deps, input),
      trace: async (input: BotTypes.BotTraceParams) => botQueryTrace(deps, input),
      watch: (input: BotTypes.BotWatchParams) => botQueryWatch(deps, input),
      talks: () => botTalkStoreList(deps),
      outsideWait: async (input: ContractsTypes.OutsideWaitInput) => outsideQueryWait(deps, input),
      outsideRead: async (input: OutsideTypes.OutsideReadParams) => outsideQueryRead(deps, input),
      watchTalks: (signal?: AbortSignal) => botTalkWatch(deps, signal),
      talk: (input: ContractsTypes.BotTalkTarget) => botTalkRead(deps, input),
      busy: (input: BotTypes.BotTargetParams) => botToolBusy(deps.busy, input),
      heavyDrafts: (input: BotTypes.BotTargetParams) => deps.heavyDrafts.get(botToolKey(input)) ?? null,
      answeredAt: (input: BotTypes.BotTargetParams) => deps.answeredAt.get(botToolKey(input)) ?? null,
      asking: (input: BotTypes.BotTargetParams) => {
        const first = deps.questions.get(botToolKey(input))?.at(0);

        return { asking: first !== undefined, askingConversationId: first?.conversationId ?? null };
      },
      routines: async (input: BotTypes.BotTargetParams) => {
        const { root, routines } = await botOpen(deps, input);

        return routines.queries.list({ conversationId: root.id }, BACKGROUND_CONTEXT);
      },
      plans: async (input: BotTypes.BotTargetParams) => botPlansRead(await botOpen(deps, input)),
      todos: async (input: BotTypes.BotTargetParams) => {
        const { conversation, todos } = await botOpen(deps, input);
        return todos.queries.list({ conversationId: conversation.id }, BACKGROUND_CONTEXT);
      },
      todosAll: async (input: BotTypes.BotTargetParams) => {
        const open = await botOpen(deps, input);
        const conversations = await botConversationList(deps, input, open);

        return Promise.all(conversations.map(async ({ id, name, isRoot }) => ({
          conversationId: id,
          name,
          isRoot,
          // SAFETY: the id comes from this bot's own conversation list just above.
          todos: await open.todos.queries.list({ conversationId: id as PiDurableTypes.ConversationId }, BACKGROUND_CONTEXT),
        })));
      },
    },
  };
}

export type BotService = ReturnType<typeof makeBotService>;
