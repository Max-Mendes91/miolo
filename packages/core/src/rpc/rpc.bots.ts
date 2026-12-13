import { makeMemoryService, memoryBotScope } from '@miolo/agents';
import { BOT_NO_SPACE, providerModelNewest, SPACE_BUILDER } from '@miolo/contracts';
import { instanceTrashScreen } from '../services/instance/instance-trash.utils';
import { authedRouter } from './rpc.procedures';
import type { RpcBotsRemoveContext, RpcContext } from '../types/rpc.types';
import type * as ContractsTypes from '@miolo/contracts';

const rpcBotsMemory = makeMemoryService();

export async function rpcBotsRemove(context: RpcBotsRemoveContext, input: ContractsTypes.BotTarget, by: ContractsTypes.TrashBy): Promise<void> {
  await context.bots.actions.stop(input).catch(() => undefined);

  try {
    await context.instances.actions.botRemove({
      ...input,
      by,
      close: async () => context.bots.actions.close(input),
    });
  } finally {
    context.cards.actions.botsChanged(input.instanceId);
    await context.brain.actions.refresh();
  }
}

export async function rpcBotsLoses(
  context: RpcBotsRemoveContext,
  input: ContractsTypes.BotTarget,
): Promise<{ chats: number; memories: number; routines: number }> {
  const [chats, routines] = await Promise.all([
    context.bots.queries.conversations(input),
    context.bots.queries.routines(input),
  ]);

  const memories = rpcBotsMemory.queries.list(memoryBotScope(context.instances.queries.bot(input).dir));

  return { chats: chats.length, memories: memories.memories.length, routines: routines.length };
}

async function rpcBotsCreate(context: RpcContext, input: ContractsTypes.BotCreateInput) {
  const botId = context.instances.actions.botCreate(input);

  context.cards.actions.botsChanged(input.instanceId);
  await context.brain.actions.refresh();

  return { instanceId: input.instanceId, botId };
}

function rpcBotsBuilderModel(context: RpcContext) {
  const builders = new Map([['anthropic', 'claude-opus'], ['openai', 'gpt-5'], ['openai-codex', 'gpt-']]);
  const provider = context.instances.queries.defaultModel()?.provider;
  const prefix = provider ? builders.get(provider) : undefined;

  if (!provider || !prefix) {
    return null;
  }

  const best = providerModelNewest(context.providers.queries.models(), provider, prefix);

  return best ? { provider, id: best.id } : null;
}

async function rpcBotsSearch(context: RpcContext, query: string) {
  const needle = query.toLowerCase();

  const found = await Promise.all(context.instances.queries.allBots().map(async (target) => {
    const chat = await context.bots.queries.history(target).catch(() => null);
    const botName = context.instances.queries.botSettings(target).name;

    return (chat?.messages ?? []).flatMap((message) => {
      const text = message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(' ');
      const at = text.toLowerCase().indexOf(needle);

      return at < 0 ? [] : [{
        ...target,
        botName,
        entryId: message.entryId,
        at: message.at,
        role: message.role,
        excerpt: `${at > 40 ? '…' : ''}${text.slice(Math.max(0, at - 40), at + needle.length + 80)}`,
      }];
    });
  }));

  return found.flat().sort((left, right) => right.at - left.at).slice(0, 50);
}

const BOT_OVERVIEW_LINE = 140;

async function rpcBotsOverview(context: RpcContext) {
  const targets = context.instances.queries.allBots();

  const bots = await Promise.all(targets.map(async (target) => {
    const chat = await context.bots.queries.history(target).catch(() => null);

    const last = [...(chat?.messages ?? [])].reverse().find((message) => message.parts.some((part) => part.type === 'text' && part.text.trim() !== ''));
    const text = last?.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(' ').replace(/\s+/gu, ' ').trim();

    return {
      ...target,
      lastLine: text === undefined ? null : text.slice(0, BOT_OVERVIEW_LINE),
      lastAt: last?.at ?? null,
    };
  }));

  const routines = await Promise.all(targets.map(async (target) => context.bots.queries.routines(target).catch(() => [])));

  return { bots, routines: routines.flat() };
}

async function rpcBotsSettingsSave(context: RpcContext, input: ContractsTypes.BotSettingsInput) {
  context.instances.actions.botSettings(input);
  await context.bots.actions.configure(input);
  context.cards.actions.botsChanged(input.instanceId);
  await context.brain.actions.refresh();
}

export const bots = {
  skills: authedRouter.bots.skills.handler(({ context }) => context.bots.queries.skills()),
  mcp: {
    shared: authedRouter.bots.mcp.shared.handler(({ context }) => context.bots.queries.mcpShared()),
    catalog: authedRouter.bots.mcp.catalog.handler(({ context, input }) => context.bots.queries.mcpCatalog(input)),
    signIn: authedRouter.bots.mcp.signIn.handler(({ context, input }) => context.bots.actions.mcpSignIn(input)),
    signInCancel: authedRouter.bots.mcp.signInCancel.handler(({ context, input }) => context.bots.actions.mcpSignInCancel(input)),
    authStatus: authedRouter.bots.mcp.authStatus.handler(({ context, input }) => context.bots.queries.mcpAuthStatus(input)),
    test: authedRouter.bots.mcp.test.handler(async ({ context, input }) => context.bots.actions.mcpTest(input)),
    add: authedRouter.bots.mcp.add.handler(async ({ context, input }) => {
      const before = (await context.bots.queries.mcpShared()).map((server) => server.name);

      await context.bots.actions.mcpAdd(input);

      const changed = context.instances.actions.mcpShare({ ...input, before });

      await Promise.all(changed.map(async (target) => context.bots.actions.configure(target)));
    }),
  },
  usage: authedRouter.bots.usage.handler(({ context, input }) => context.bots.queries.usage(input)),
  history: authedRouter.bots.history.handler(({ context, input }) => context.bots.queries.history(input)),
  storage: authedRouter.bots.storage.handler(async ({ context, input }) => {
    const target = context.instances.queries.botSettings(input);
    const stored = await context.bots.queries.storage(input);

    return { ...stored, artifacts: context.artifacts.queries.sizeBy({ instanceId: input.instanceId, by: target.name }) };
  }),
  drafts: authedRouter.bots.drafts.handler(async ({ context, input }) => context.bots.queries.drafts(input)),
  trace: authedRouter.bots.trace.handler(async ({ context, input }) => context.bots.queries.trace(input)),
  search: authedRouter.bots.search.handler(async ({ context, input }) => rpcBotsSearch(context, input.query)),
  overview: authedRouter.bots.overview.handler(async ({ context }) => rpcBotsOverview(context)),
  attachment: authedRouter.bots.attachment.handler(({ context, input }) => context.bots.queries.attachment(input)),
  watch: authedRouter.bots.watch.handler(({ context, input, signal }) => context.bots.queries.watch({ ...input, signal })),
  send: authedRouter.bots.send.handler(({ context, input }) => context.bots.actions.send(input)),
  stop: authedRouter.bots.stop.handler(({ context, input }) => context.bots.actions.stop(input)),
  queue: authedRouter.bots.queue.handler(async ({ context, input }) => context.bots.actions.queue(input)),
  clearHistory: authedRouter.bots.clearHistory.handler(async ({ context, input }) => context.bots.actions.clearHistory(input)),
  draftsClean: authedRouter.bots.draftsClean.handler(async ({ context, input }) => ({ freed: await context.bots.actions.draftsClean(input) })),
  draftsSeen: authedRouter.bots.draftsSeen.handler(async ({ context, input }) => context.bots.actions.draftsSeen(input)),
  command: authedRouter.bots.command.handler(async ({ context, input }) => context.bots.actions.command(input)),
  subagents: authedRouter.bots.subagents.handler(async ({ context, input }) => context.bots.queries.subagents(input)),
  subagentChat: authedRouter.bots.subagentChat.handler(async ({ context, input }) => context.bots.queries.subagentChat(input)),
  subagentStop: authedRouter.bots.subagentStop.handler(async ({ context, input }) => context.bots.actions.subagentStop(input)),
  waits: authedRouter.bots.waits.handler(async ({ context, input }) => context.bots.queries.waits(input)),
  talks: authedRouter.bots.talks.handler(({ context }) => context.bots.queries.talks()),
  watchTalks: authedRouter.bots.watchTalks.handler(({ context, signal }) => context.bots.queries.watchTalks(signal)),
  talk: authedRouter.bots.talk.handler(async ({ context, input }) => context.bots.queries.talk(input)),
  talkStop: authedRouter.bots.talkStop.handler(async ({ context, input }) => context.bots.actions.talkStop(input)),
  cancelWait: authedRouter.bots.cancelWait.handler(async ({ context, input }) => context.bots.actions.cancelWait(input)),
  backgroundStop: authedRouter.bots.backgroundStop.handler(async ({ context, input }) => context.bots.actions.backgroundStop(input)),
  conversations: authedRouter.bots.conversations.handler(async ({ context, input }) => context.bots.queries.conversations(input)),
  threads: authedRouter.bots.threads.handler(async ({ context, input }) => context.bots.queries.threads(input)),
  renameThread: authedRouter.bots.renameThread.handler(async ({ context, input }) => context.bots.actions.renameThread(input)),
  archiveThread: authedRouter.bots.archiveThread.handler(async ({ context, input }) => context.bots.actions.archiveThread(input)),
  restoreThread: authedRouter.bots.restoreThread.handler(async ({ context, input }) => context.bots.actions.restoreThread(input)),
  threadSummary: authedRouter.bots.threadSummary.handler(async ({ context, input }) => context.bots.actions.threadSummary(input)),
  newConversation: authedRouter.bots.newConversation.handler(async ({ context, input }) => context.bots.actions.newConversation(input)),
  fork: authedRouter.bots.fork.handler(async ({ context, input }) => context.bots.actions.fork(input)),
  moveConversations: authedRouter.bots.moveConversations.handler(async ({ context, input }) => context.bots.actions.moveConversations(input)),
  renameConversation: authedRouter.bots.renameConversation.handler(async ({ context, input }) => context.bots.actions.renameConversation(input)),
  deleteConversation: authedRouter.bots.deleteConversation.handler(async ({ context, input }) => context.bots.actions.deleteConversation(input)),
  closeReview: authedRouter.bots.closeReview.handler(async ({ context, input }) => context.bots.actions.closeReview(input)),
  answer: authedRouter.bots.answer.handler(async ({ context, input }) => context.bots.actions.answer(input)),
  reply: authedRouter.bots.reply.handler(async ({ context, input }) => context.bots.actions.reply(input)),
  react: authedRouter.bots.react.handler(async ({ context, input }) => context.bots.actions.react(input)),
  pin: authedRouter.bots.pin.handler(async ({ context, input }) => context.bots.actions.pin(input)),
  deleteMessage: authedRouter.bots.deleteMessage.handler(async ({ context, input }) => context.bots.actions.deleteMessage(input)),
  learnedSkills: authedRouter.bots.learnedSkills.handler(({ context, input }) => context.bots.queries.learnedSkills(input)),
  learnSkill: authedRouter.bots.learnSkill.handler(async ({ context, input }) => context.bots.actions.learnSkill(input)),
  skillCatalog: authedRouter.bots.skillCatalog.handler(({ context, input }) => context.bots.queries.skillCatalog(input)),
  skillSave: authedRouter.bots.skillSave.handler(async ({ context, input }) => context.bots.actions.skillSave(input)),
  skillDelete: authedRouter.bots.skillDelete.handler(async ({ context, input }) => context.bots.actions.skillDelete(input)),
  computerStatus: authedRouter.bots.computerStatus.handler(async ({ context, input }) => context.bots.queries.computerStatus(input)),
  computerSettings: authedRouter.bots.computerSettings.handler(({ context, input }) => {
    context.bots.actions.computerSettings(input);
  }),
  place: authedRouter.bots.place.handler(({ context, input }) => {
    context.instances.actions.botPlace(input);
  }),
  create: authedRouter.bots.create.handler(async ({ context, input }) => ({ botId: (await rpcBotsCreate(context, input)).botId })),
  spaceBuilder: authedRouter.bots.spaceBuilder.handler(async ({ context }) => {
    const found = context.instances.queries.allBots().find((bot) => context.instances.queries.botSettings(bot).name === SPACE_BUILDER.name);

    return found ?? rpcBotsCreate(context, { instanceId: BOT_NO_SPACE, values: { ...SPACE_BUILDER, model: rpcBotsBuilderModel(context) } });
  }),
  turn: authedRouter.bots.turn.handler(async ({ context, input: { on, ...target } }) => rpcBotsSettingsSave(context, {
    ...target,
    values: { ...context.instances.queries.botSettings(target), on },
  })),
  remove: authedRouter.bots.remove.handler(async ({ context, input }) => rpcBotsRemove(context, input, instanceTrashScreen(context.reqHeaders))),
  secrets: {
    answer: authedRouter.bots.secrets.answer.handler(async ({ context, input }) => context.bots.actions.secret(input)),
    account: authedRouter.bots.secrets.account.handler(async ({ context, input }) => context.bots.actions.account(input)),
    save: authedRouter.bots.secrets.save.handler(async ({ context, input }) => context.bots.actions.secretSave(input)),
    list: authedRouter.bots.secrets.list.handler(async ({ context, input }) => {
      const stored = await context.instances.queries.storedSecrets(input);

      return stored.map(({ name, hosts, scope }) => ({ name, hosts, scope }));
    }),
    remove: authedRouter.bots.secrets.remove.handler(async ({ context, input }) => {
      await context.instances.actions.botSecretRemove(input);
      await context.bots.actions.configure(input);
    }),
  },
  settings: {
    get: authedRouter.bots.settings.get.handler(({ context, input }) => context.instances.queries.botSettings(input)),
    set: authedRouter.bots.settings.set.handler(async ({ context, input }) => rpcBotsSettingsSave(context, input)),
  },
};
