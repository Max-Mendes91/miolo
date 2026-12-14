import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { randomUUID } from 'node:crypto';
import { match, P } from 'ts-pattern';
import { memoryRecapReply } from '../../types/memory.types';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { modelNarration } from '../model/model.utils';
import { QUESTION_OWNER_ANSWER } from '../question/question.constants';
import { SKILL_CONTEXT_MAX, SKILL_REVIEW_ANSWER, SKILL_REVIEW_ASK, SKILL_REVIEW_AUTO, SKILL_REVIEW_RULES, SKILL_STEP_CHARS } from '../skill/skill.constants';
import { skillProposed, skillRead } from '../skill/skill.utils';
import { memoryToolFlush } from './memory-tool.utils';
import {
  MEMORY_RECAP_AFTER_TURNS,
  MEMORY_RECAP_PENDING_MS,
  MEMORY_RECAP_PROMPT,
  MEMORY_RECAP_QUIET_MS,
  MEMORY_RECAP_QUIET_TURNS,
  MEMORY_RECAP_SHOWN_CHARS,
  MEMORY_RECAP_WINDOW,
} from './memory.constants';
import { memoryApply, memoryBotScope, memoryCheapModel, memoryLogged, memoryRead, memoryRedact, memorySpaceScope, memorySpent, memoryUpdate } from './memory.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as MemoryTypes from '../../types/memory.types';
import type { Message } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotCloseReview } from '@miolo/contracts';

const memoryRecapRunning = new Map<string, Promise<void>>();

const memoryRecapQuiet = new Map<string, ReturnType<typeof setTimeout>>();

const memoryRecapPending = new Map<string, MemoryTypes.MemoryRecapPending>();

const MEMORY_RECAP_OWNER_KINDS = new Set(['pi.user', ATTACHMENT_ENTRY]);

const MEMORY_RECAP_INNER_KINDS = new Set(['pi.assistant', 'pi.tool-result', 'pi.system', QUESTION_OWNER_ANSWER]);

function memoryRecapText(message: Message): string {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [modelNarration(block) ?? ''])).join(''));
}

function memoryRecapSteps(entries: readonly PiDurableTypes.EntryRecord[], secrets: string[]): string {
  return entries.flatMap((entry) => (entry.model ?? []).flatMap((message) => {
    if (message.role === 'assistant') {
      return message.content.flatMap((block) => (block.type === 'toolCall' ? [`Step: ${block.name} ${JSON.stringify(block.arguments).slice(0, SKILL_STEP_CHARS)}`] : []));
    }

    return message.role === 'toolResult' && message.isError ? [`Failed: ${message.toolName}: ${memoryRecapText(message).slice(0, SKILL_STEP_CHARS)}`] : [];
  })).map((line) => memoryRedact(line, secrets)).join('\n');
}

export async function memoryRecapSecrets(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget): Promise<string[]> {
  const seen = await deps.secrets.seen(target).catch(() => []);
  const values = await Promise.all(seen.map(async ({ qualified }) => deps.secrets.source.queries.value({ name: qualified }).catch(() => null)));

  return values.flatMap((value) => (value ? [value] : []));
}

function memoryRecapStateOf(file: MemoryTypes.MemoryFile, conversationId: number): MemoryTypes.MemoryRecapState {
  return new Map(Object.entries(file.reviews)).get(String(conversationId)) ?? { reviewedEntry: 0, answers: 0 };
}

function memoryRecapKey(target: BotTypes.BotTarget, conversationId: number): string {
  return `${target.instanceId}/${target.botId}/${conversationId}`;
}

export function memoryRecapDrop(target: BotTypes.BotTarget, conversationId: number) {
  const key = memoryRecapKey(target, conversationId);

  clearTimeout(memoryRecapQuiet.get(key));
  memoryRecapQuiet.delete(key);
  memoryRecapForget(key);
}

function memoryRecapForget(key: string) {
  clearTimeout(memoryRecapPending.get(key)?.timer);
  memoryRecapPending.delete(key);
}

async function memoryRecapPropose(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: Pick<BotTypes.BotOpen, 'conversation'>,
): Promise<MemoryTypes.MemoryRecapProposal> {
  const scope = memoryBotScope(target.dir);
  const file = memoryRead(scope);

  const page = await open.conversation.commit(async (tx) => tx.scanEntries({
    conversationId: open.conversation.id,
    order: 'descending',
  }, MEMORY_RECAP_WINDOW * 2, undefined), BACKGROUND_CONTEXT);

  const { reviewedEntry } = memoryRecapStateOf(file, open.conversation.id);
  const entries = [...page.items].reverse().filter((entry) => entry.id > reviewedEntry);
  const latest = entries.at(-1)?.id ?? reviewedEntry;
  const said = entries.filter((entry) => MEMORY_RECAP_OWNER_KINDS.has(entry.kind) || entry.kind === 'pi.assistant');
  const secrets = await memoryRecapSecrets(deps, target);
  const wantsSkills = target.skillLearning !== 'off';
  const nothing: MemoryTypes.MemoryRecapProposal = { status: 'nothing', conversationId: open.conversation.id, latest, ops: [], changes: [], skill: null };

  const chat = said.slice(-MEMORY_RECAP_WINDOW).flatMap((entry) => (entry.model ?? []).flatMap((message) => {
    const text = message.role === 'user' || message.role === 'assistant' ? memoryRecapText(message).trim() : '';

    return text ? [`${message.role === 'user' ? 'Owner' : 'Bot'}: ${memoryRedact(text, secrets)}`] : [];
  })).join('\n\n');

  const steps = wantsSkills ? memoryRecapSteps(entries.slice(-MEMORY_RECAP_WINDOW * 2), secrets) : '';

  const model = await memoryCheapModel(deps, target);

  if (!chat || !said.some((entry) => MEMORY_RECAP_OWNER_KINDS.has(entry.kind)) || !model) {
    return nothing;
  }

  const space = memorySpaceScope(target);

  const shown = JSON.stringify({
    count: file.memories.length,
    limit: scope.limit,
    memories: file.memories,
    spaceMemories: space ? memoryRead(space).memories.map((memory) => memory.text) : [],
  }).slice(0, MEMORY_RECAP_SHOWN_CHARS);

  const learned = wantsSkills ? skillRead(target.dir) : null;

  const usageId = randomUUID();

  const reply = await deps.models.models.completeSimple(model, {
    systemPrompt: learned ? [MEMORY_RECAP_PROMPT, SKILL_REVIEW_RULES, target.skillLearning === 'auto' ? SKILL_REVIEW_AUTO : SKILL_REVIEW_ASK, SKILL_REVIEW_ANSWER].join('\n\n') : MEMORY_RECAP_PROMPT,
    messages: [{
      role: 'user',
      content: [
        target.globalInstructions ? `<owner_instructions>\n${target.globalInstructions}\n</owner_instructions>` : '',
        `<memories>${shown}</memories>`,
        learned ? `<learned_skills>${JSON.stringify({ skills: learned.skills.map(({ slug, name, description }) => ({ slug, name, description })), declined: learned.declined })}</learned_skills>` : '',
        `<chat>\n${learned && steps ? `${chat}\n\n${steps}` : chat}\n</chat>`,
      ].filter(Boolean).join('\n\n'),
      timestamp: Date.now(),
    }],
  });

  await memorySpent(scope, reply, 'memory', usageId);

  if (reply.stopReason === 'error' || reply.stopReason === 'aborted') {
    return { ...nothing, status: 'failed' };
  }

  const text = memoryRecapText(reply);
  const answer = memoryRecapReply.safeParse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));

  const ops = answer.success
    ? answer.data.operations.map((op): MemoryTypes.MemoryOp => (op.type === 'forget' ? op : { ...op, text: memoryRedact(op.text, secrets), always: op.type === 'add' ? op.always : null }))
    : [];

  const previewed = ops.flatMap((op) => {
    const change = memoryApply(file.memories, [op], 'review', scope.limit).changes.at(0);

    return change ? [{ op, change }] : [];
  });

  const skill = learned && answer.success && answer.data.skill
    ? { idea: answer.data.skill, context: `${chat}\n\n${steps}`.slice(-SKILL_CONTEXT_MAX), secrets }
    : null;

  return {
    status: previewed.length > 0 ? 'ready' : 'nothing',
    conversationId: open.conversation.id,
    latest,
    ops: previewed.map(({ op }) => op),
    changes: previewed.map(({ change }) => change),
    skill,
  };
}

async function memoryRecapApply(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  { proposal, keep }: MemoryTypes.MemoryRecapApplyParams,
): Promise<void> {
  if (proposal.status === 'failed') {
    return;
  }

  const scope = memoryBotScope(target.dir);
  const kept = keep === 'all' ? proposal.ops : proposal.ops.filter((_op, index) => keep.includes(index));
  const reviewed = { [String(proposal.conversationId)]: { reviewedEntry: proposal.latest, answers: 0 } };

  await memoryUpdate(scope, (now) => {
    const applied = memoryApply(now.memories, kept, 'review', scope.limit);

    return {
      ...now,
      memories: applied.memories,
      reviews: { ...now.reviews, ...reviewed },
      log: memoryLogged(now, proposal.latest, applied.changes),
    };
  });

  if (proposal.skill) {
    await skillProposed(deps, target, proposal.skill.idea, proposal.skill.context, proposal.skill.secrets, proposal.conversationId);
  }
}

export async function memoryRecapReview(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: Pick<BotTypes.BotOpen, 'conversation'>,
): Promise<BotCloseReview> {
  const key = memoryRecapKey(target, open.conversation.id);

  memoryRecapForget(key);

  return memoryRecapLocked(key, async () => {
    const proposal = await memoryRecapPropose(deps, target, open).catch((): null => null);

    if (proposal?.status === 'nothing') {
      await memoryRecapApply(deps, target, { proposal, keep: 'all' });
    }

    if (proposal?.status !== 'ready') {
      return { status: proposal?.status ?? 'failed', reviewId: null, changes: [] };
    }

    const reviewId = randomUUID();

    memoryRecapPending.set(key, {
      reviewId,
      proposal,
      timer: setTimeout(() => memoryRecapForget(key), MEMORY_RECAP_PENDING_MS),
    });

    return { status: 'ready', reviewId, changes: proposal.changes };
  });
}

async function memoryRecapLocked<T>(key: string, run: () => Promise<T>): Promise<T> {
  await memoryRecapRunning.get(key);

  const work = run();
  const settled = work.then(() => undefined, () => undefined);

  memoryRecapRunning.set(key, settled);

  try {
    return await work;
  } finally {
    if (memoryRecapRunning.get(key) === settled) {
      memoryRecapRunning.delete(key);
    }
  }
}

function memoryRecapTake(target: BotTypes.BotTarget, conversationId: number, reviewId: string): MemoryTypes.MemoryRecapProposal | null {
  const key = memoryRecapKey(target, conversationId);
  const pending = memoryRecapPending.get(key);

  if (pending?.reviewId !== reviewId) {
    return null;
  }

  memoryRecapForget(key);

  return pending.proposal;
}

async function memoryRecap(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, open: Pick<BotTypes.BotOpen, 'conversation'>): Promise<void> {
  const key = memoryRecapKey(target, open.conversation.id);

  if (memoryRecapRunning.has(key)) {
    return;
  }

  await memoryRecapLocked(key, async () => {
    const proposal = await memoryRecapPropose(deps, target, open);

    await memoryRecapApply(deps, target, { proposal, keep: 'all' });
  });
}

export async function memoryRecapClose(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  { open, memory }: MemoryTypes.MemoryRecapCloseParams,
): Promise<void> {
  if (!target.memory || !target.learns || memory === 'skip') {
    return;
  }

  if (memory) {
    const proposal = memoryRecapTake(target, open.conversation.id, memory.reviewId);

    if (proposal) {
      await memoryRecapApply(deps, target, { proposal, keep: memory.keep });
    }

    return;
  }

  if (target.closeMemory !== 'off') {
    await memoryRecap(deps, target, open);
  }
}

export async function memoryRecapAfterRun(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: Pick<BotTypes.BotOpen, 'conversation'>,
  view: PiDurableTypes.ConversationView,
): Promise<void> {
  const key = memoryRecapKey(target, open.conversation.id);

  memoryRecapForget(key);

  const last = [...view.entries].reverse().find((entry) => entry.kind === 'pi.assistant' || entry.kind === 'pi.tool-result');
  const reply = last?.model?.at(-1);
  const isDone = reply?.role === 'assistant' && reply.stopReason !== 'error' && reply.stopReason !== 'aborted';

  await memoryToolFlush(target, open.conversation.id, isDone, last?.id ?? 0, async () => memoryRecapSecrets(deps, target));

  const asked = [...view.entries].reverse().find((entry) => !MEMORY_RECAP_INNER_KINDS.has(entry.kind));

  if (!target.memory || !target.learns || !isDone || !asked || !MEMORY_RECAP_OWNER_KINDS.has(asked.kind)) {
    return;
  }

  const scope = memoryBotScope(target.dir);

  const counted = await memoryUpdate(scope, (file) => {
    const state = memoryRecapStateOf(file, open.conversation.id);

    return { ...file, reviews: { ...file.reviews, [String(open.conversation.id)]: { ...state, answers: state.answers + 1 } } };
  });

  const { answers } = memoryRecapStateOf(counted, open.conversation.id);
  clearTimeout(memoryRecapQuiet.get(key));

  if (answers >= MEMORY_RECAP_AFTER_TURNS) {
    await memoryRecap(deps, target, open);

    return;
  }

  memoryRecapQuiet.set(key, setTimeout(() => {
    memoryRecapQuiet.delete(key);

    if (memoryRecapStateOf(memoryRead(scope), open.conversation.id).answers >= MEMORY_RECAP_QUIET_TURNS) {
      void memoryRecap(deps, deps.find(target) ?? target, open).catch(() => undefined);
    }
  }, MEMORY_RECAP_QUIET_MS));
}
