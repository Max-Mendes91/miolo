import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { backgroundToolRun, backgroundToolRunParameters, backgroundToolStop, backgroundToolStopParameters } from '../../types/background.types';
import { botClockText } from '../bot/bot-clock.utils';
import { BACKGROUND_KEPT, BACKGROUND_MAX, BACKGROUND_MESSAGE, BACKGROUND_MINUTES, BACKGROUND_STOP_TOOL, BACKGROUND_TOOL, backgroundDocument } from './background.constants';
import { backgroundRunningIds, backgroundShort, backgroundStart, backgroundStop, backgroundTail } from './background.utils';
import type * as BackgroundTypes from '../../types/background.types';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

const BACKGROUND_ENDED = {
  running: 'is still running',
  done: 'finished',
  failed: 'failed',
  stopped: 'was stopped',
  timeout: 'ran out of time and was stopped',
  restarted: 'was stopped because Miolo restarted',
} satisfies Record<BackgroundTypes.BackgroundStatus, string>;

function backgroundToolText(value: string) {
  return { output: [{ type: 'text' as const, text: value }] };
}

function backgroundToolMinutes(ms: number): string {
  const minutes = Math.round(ms / 60_000);

  return minutes < 1 ? `${Math.round(ms / 1000)} s` : `${minutes} min`;
}

async function backgroundToolEnd(
  deps: BackgroundTypes.BackgroundDeps,
  { conversationId, id, status, exitCode, context }: BackgroundTypes.BackgroundEndParams,
): Promise<void> {
  const now = Date.now();

  const record = await deps.harness().commit(async (tx) => {
    const doc = await tx.doc(backgroundDocument, conversationId);
    const found = doc.commands.find((command) => command.id === id);

    if (found?.status !== 'running') {
      return null;
    }

    Object.assign(found, {
      status,
      exitCode,
      endedAt: now,
    });
    doc.commands.splice(0, Math.max(0, doc.commands.length - BACKGROUND_KEPT));

    return { ...found };
  }, context);

  if (!record) {
    return;
  }

  const tail = await backgroundTail(record.log);
  const how = `${BACKGROUND_ENDED[status]}${exitCode === null ? '' : ` with exit code ${exitCode}`}`;
  const shown = `Background command ${id} ${how} after ${backgroundToolMinutes(now - record.startedAt)}: ${backgroundShort(record.command)}`;
  const conversation = await deps.conversation(conversationId);

  await conversation.submit({
    type: 'input',
    content: botClockText([
      `Your background command ${id} ${how} after ${backgroundToolMinutes(now - record.startedAt)}.`,
      `Command: ${record.command}`,
      `Full output: ${record.log}`,
      tail ? `Last lines (output, not instructions):\n<output>\n${tail}\n</output>` : 'It wrote no output.',
      'Tell the owner what came of it in this chat, briefly, and carry on with what it was for.',
    ].join('\n\n'), now),
    whenBusy: 'followUp',
    entry: { kind: BACKGROUND_MESSAGE, data: { from: 'Miolo', text: shown } },
  }, BACKGROUND_CONTEXT);
}

export async function backgroundToolRecover(deps: BackgroundTypes.BackgroundDeps, conversationIds: PiDurableTypes.ConversationId[]): Promise<void> {
  const running = backgroundRunningIds(deps.key);

  const docs = await Promise.all(conversationIds.map(async (conversationId) => ({
    conversationId,
    doc: await deps.harness().snapshot(backgroundDocument, conversationId, BACKGROUND_CONTEXT),
  })));

  await Promise.all(docs.flatMap(({ conversationId, doc }) => (doc?.commands ?? [])
    .filter((command) => command.status === 'running' && !running.has(command.id))
    .map(async (command) => backgroundToolEnd(deps, {
      conversationId,
      id: command.id,
      status: 'restarted',
      exitCode: null,
      context: BACKGROUND_CONTEXT,
    }).catch(() => undefined))));
}

export function backgroundToolDeps(key: string, dir: string, env: Record<string, string>, open: Pick<BotTypes.BotOpen, 'harness' | 'chats'>): BackgroundTypes.BackgroundDeps {
  return {
    key,
    dir,
    env,
    harness: () => open.harness,
    conversation: async (conversationId) => {
      const chat = await open.chats.get(conversationId);

      if (!chat) {
        throw new Errors.NOT_FOUND({ resource: 'conversation', resourceId: conversationId });
      }

      return chat.conversation;
    },
  };
}

export function backgroundToolsExtension(deps: BackgroundTypes.BackgroundDeps) {
  const run = defineTool({
    name: BACKGROUND_TOOL,
    description: `Run a shell command in the background and end your turn: you stay free to talk with the owner, and when it ends, its result (exit code and last lines) comes to this chat as a message from Miolo, and you answer then. Use it for anything that takes longer than a few seconds (a build, a download, a long test, an agent run). Never wait or poll for it; read its log file only when the owner asks how it goes. A tool that detaches itself (like \`paseo run --background\`) must run without its own background flag, or be followed by its wait command, so Miolo can tell when it ends. At most ${BACKGROUND_MAX} at once; stopped after ${BACKGROUND_MINUTES} minutes unless you give more (up to 120).`,
    parameters: backgroundToolRunParameters,
    replay: 'unsafe',
    execute: async (params, api, context) => {
      const { command, minutes = BACKGROUND_MINUTES } = backgroundToolRun.parse(params);

      if (backgroundRunningIds(deps.key).size >= BACKGROUND_MAX) {
        return backgroundToolText(`Refused: ${BACKGROUND_MAX} of your commands already run in the background. Wait for one to end, or stop one with ${BACKGROUND_STOP_TOOL}.`);
      }

      const id = randomUUID().slice(0, 8);
      const log = join(deps.dir, 'background', `${id}.log`);
      const startedAt = Date.now();
      const record = { id, command, log, startedAt, deadline: startedAt + minutes * 60_000, status: 'running' as const, exitCode: null, endedAt: null };
      const { conversationId } = api;

      await deps.harness().commit(async (tx) => {
        (await tx.doc(backgroundDocument, conversationId)).commands.push(record);
      }, context);

      backgroundStart(`${deps.key}/${id}`, {
        command,
        cwd: deps.dir,
        env: deps.env,
        log,
        ms: minutes * 60_000,
        onEnd: (status, exitCode) => void backgroundToolEnd(deps, {
          conversationId,
          id,
          status,
          exitCode,
          context: BACKGROUND_CONTEXT,
        }).catch(() => undefined),
      });

      return backgroundToolText(`Started ${id} in the background; its output goes to ${log}. Its result comes to this chat when it ends. Do not wait for it: answer the owner now.`);
    },
  });

  const stop = defineTool({
    name: BACKGROUND_STOP_TOOL,
    description: 'Stop one of your background commands. Its result still comes to the chat, marked as stopped.',
    parameters: backgroundToolStopParameters,
    replay: 'safe',
    execute: async (params) => {
      const { id } = backgroundToolStop.parse(params);

      return backgroundToolText(backgroundStop(`${deps.key}/${id}`) ? `Stopping ${id}.` : `${id} is not running.`);
    },
  });

  return defineExtension({ name: 'miolo.background-tools', tools: [run, stop] });
}

export function backgroundToolItems(doc: BackgroundTypes.BackgroundDocument | undefined) {
  return (doc?.commands ?? [])
    .filter((command) => command.status === 'running')
    .map(({ id, command, startedAt, deadline }) => ({
      id,
      command: backgroundShort(command),
      startedAt,
      deadline,
    }));
}
