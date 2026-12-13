import { BOT_MAIN_CONVERSATION_ID } from '@miolo/contracts';
import { COLOR_BY_ID } from '@miolo/ui';
import { rpc } from '../../services/rpc/rpc.client';
import { artifactToolOutput } from '../../types/artifact.types';
import { chatBrowserOpenInput, chatBrowserOpenOutput, chatTalkToolInput } from '../../types/chat.types';
import { chatMentionSuggestions } from './chat-mention.utils';
import type * as ChatTypes from '../../types/chat.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { BotFaceMood } from '@miolo/ui';
import type { CSSProperties } from 'react';

export function chatEscape(event: KeyboardEvent) {
  if (event.target instanceof Element && event.target.closest('[data-keeps-escape]')) {
    event.preventDefault();

    return;
  }

  const holder = event.target instanceof Element ? event.target.closest('[role="dialog"]') : null;
  const stop = (holder ?? document).querySelector<HTMLButtonElement>('button[aria-label="Stop"]');

  if (stop) {
    event.preventDefault();
    stop.click();
  }
}

export function chatBotMood(bot: ContractsTypes.BotSummary): BotFaceMood {
  if (!bot.on) {
    return 'asleep';
  }

  if (bot.asking) {
    return 'asking';
  }

  return bot.busy ? 'thinking' : 'resting';
}

export function chatRevealTarget(chat: ContractsTypes.BotChat | null, openedAt: number): ChatTypes.ChatRevealTarget {
  if (chat?.busy) {
    return { text: chat.writing ?? '', finishedId: null };
  }

  const last = chat?.messages.at(-1);
  const ending = last?.parts.at(-1);

  if (last?.role !== 'assistant' || last.at < openedAt || ending?.type !== 'text') {
    return { text: null, finishedId: null };
  }

  return { text: ending.text, finishedId: last.id };
}

export function chatBlocks(parts: ContractsTypes.BotMessagePart[]): ChatTypes.ChatBlock[] {
  return parts.reduce<ChatTypes.ChatBlock[]>((blocks, part, index) => {
    const last = blocks.at(-1);

    if (part.type !== 'tool') {
      return [...blocks, { kind: part.type, index, text: part.text }];
    }

    return last?.kind === 'tools'
      ? [...blocks.slice(0, -1), { ...last, tools: [...last.tools, part.tool] }]
      : [...blocks, { kind: 'tools', index, tools: [part.tool] }];
  }, []);
}

export async function chatImageFit(file: File, maxSide: number): Promise<Blob> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    return file;
  }

  const bitmap = await createImageBitmap(file).catch(() => null);

  if (!bitmap) {
    return file;
  }

  const scale = maxSide / Math.max(bitmap.width, bitmap.height);

  if (scale >= 1) {
    bitmap.close();

    return file;
  }

  const canvas = document.createElement('canvas');

  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), file.type, 0.9);
  });
}

export function chatPanesUsed(chat: ContractsTypes.BotChat, since: number): ChatTypes.ChatPaneUse[] {
  return chat.messages
    .filter((message, index, messages) => message.at >= since || (chat.busy && index === messages.length - 1))
    .flatMap((message) => message.parts)
    .flatMap((part): ChatTypes.ChatPaneUse[] => {
      if (part.type !== 'tool' || part.tool.status === 'failed') {
        return [];
      }

      const name = part.tool.name.replace(/^[a-z0-9-]+__/u, '');

      const shownTab = name === 'browser_open' && chatBrowserShown(part.tool.input) ? chatBrowserOpened(part.tool.output) : null;
      const heldTab = name === 'browser_takeover' && part.tool.status === 'running' ? chat.question?.takeover?.tab : undefined;
      const tab = shownTab ?? heldTab;

      if (tab) {
        return [{ id: part.tool.id, pane: 'web', tab }];
      }

      if (name === 'terminal_run') {
        return [{ id: part.tool.id, pane: 'terminal' }];
      }

      const parsed = /^artifact_(?:create|update)$/u.test(name) && part.tool.status === 'done' ? artifactToolOutput.safeParse(part.tool.output) : null;

      return parsed?.success ? [{ id: part.tool.id, pane: 'artifact', artifact: parsed.data }] : [];
    });
}

export function chatToolTitle(name: string): string {
  return name.replace(/^[a-z0-9-]+__/u, '').replaceAll('_', ' ').replace(/^./u, (first) => first.toUpperCase());
}

export function chatStep(chat: ContractsTypes.BotChat | null): string | null {
  const last = chat?.messages.at(-1);
  const running = last?.role === 'assistant' ? last.parts.flatMap((part) => (part.type === 'tool' && part.tool.status === 'running' ? [part] : [])).at(-1) : undefined;

  const drafting = chat?.drafting;

  if (!running && drafting) {
    return `${chatToolTitle(drafting.tool)}${drafting.path ? `: ${drafting.path}` : ''}${drafting.lines > 0 ? ` · ${drafting.lines} lines` : ''}`;
  }

  if (!running) {
    return null;
  }

  const input = running.tool.input.replaceAll(/\s+/gu, ' ').replaceAll(/[{}"]/gu, '').trim();

  return input ? `${chatToolTitle(running.tool.name)}: ${input.slice(0, 80)}` : chatToolTitle(running.tool.name);
}

export function chatLastSent(chat: ContractsTypes.BotChat | null): string | null {
  const sent = chat?.messages.filter((message) => message.role === 'user' && message.from === null).at(-1);

  const text = sent?.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n') ?? '';

  return text.length > 0 ? text : null;
}

const CHAT_SUGGESTIONS_MAX = 8;

const CHAT_COMMANDS = [
  { command: 'compact', note: 'Summarise the older messages so the bot has room to think. Add what to keep: /compact the Google module' },
  { command: 'reset', note: 'Start a new session; the old messages stay here to read. Add a note to carry over: /reset keep working on Gmail' },
  { command: 'retry', note: 'Send your last message again' },
  { command: 'cancel', note: 'Stop what the bot is doing now' },
] as const;

export function chatTypedCommand(draft: string): { command: ContractsTypes.BotCommand; note: string } | null {
  const typed = /^\/(compact|reset|retry|cancel)(?:\s+([\s\S]*))?$/u.exec(draft.trim());
  const command = CHAT_COMMANDS.find((item) => item.command === typed?.[1])?.command;

  return command ? { command, note: typed?.[2]?.trim() ?? '' } : null;
}

export function chatPlaceholder(isOff: boolean, isCompacting: boolean): string {
  if (isOff) {
    return 'Turned off';
  }

  return isCompacting ? 'Summarising earlier messages, one moment…' : 'Message';
}

export function chatSuggestions(draft: string, lists: ChatTypes.ChatMentionLists): ChatTypes.ChatSuggestion[] {
  const token = /(?:^|\s)([/@$][^\s]*)$/u.exec(draft)?.[1] ?? '';
  const typed = token.slice(1).toLowerCase();

  if (token.startsWith('/') && draft.trim() === token) {
    return CHAT_COMMANDS.filter(({ command }) => command.startsWith(typed)).map(({ command, note }) => ({
      key: command, label: `/${command}`, note, insert: '', command,
    }));
  }

  if (token.startsWith('@')) {
    return chatMentionSuggestions(draft, token, lists);
  }

  if (token.startsWith('$')) {
    return lists.skills.filter((name) => name.toLowerCase().startsWith(typed)).slice(0, CHAT_SUGGESTIONS_MAX).map((name) => ({
      key: name, label: `$${name}`, note: 'Use this skill', insert: `${draft.slice(0, -token.length)}$${name} `, command: null,
    }));
  }

  return [];
}

export function chatMemoryAt(messages: ContractsTypes.BotMessage[], chat: ContractsTypes.BotChat | null): Map<number, ContractsTypes.BotChat['memoryNotes']> {
  return (chat?.memoryNotes ?? []).reduce((placed, note) => {
    const at = messages.filter((message) => message.entryId <= note.afterEntryId).at(-1)?.entryId;

    return at === undefined ? placed : new Map(placed).set(at, [...placed.get(at) ?? [], note]);
  }, new Map<number, ContractsTypes.BotChat['memoryNotes']>());
}

function chatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${Math.round(tokens / 100_000) / 10}M`;
  }

  return tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);
}

export function chatContextShare(context: NonNullable<ContractsTypes.BotChat['context']>): number {
  return Math.min(1, context.usedTokens / context.windowTokens);
}

export function chatContextLevel(share: number): 'ok' | 'warn' | 'full' {
  if (share >= 0.95) {
    return 'full';
  }

  return share >= 0.8 ? 'warn' : 'ok';
}

export function chatContextLabel(context: NonNullable<ContractsTypes.BotChat['context']>): string {
  return `${chatTokens(context.usedTokens)} of ${chatTokens(context.windowTokens)} · ${Math.round(chatContextShare(context) * 100)} %`;
}

export function chatEmptyHint(bot: ContractsTypes.BotSummary): string {
  const greeting = bot.managesSpaces ? `Tell ${bot.name} what you want to keep an eye on.` : `Say hello to ${bot.name}.`;

  return bot.on ? greeting : `${bot.name} is turned off. Its chat is kept.`;
}

export function chatSpaceBuilderGreeting(name: string): string {
  return [
    `Hi, I am ${name}. I set up spaces with you: a space is one thing of yours that Miolo looks after, like a mailbox, a folder or a few servers, with a card on your home screen and a bot that works in it.`,
    'Tell me in your own words what you want to see when you open it: what matters first, and what you want to act on. Not sure yet? Say so, and I will draw two or three first screens for you to choose from.',
    'Accounts and keys come only after you like the design, and nothing is built until you say so.',
  ].join('\n\n');
}

export function chatOpenUrl(url: string) {
  void rpc.system.openUrl({ url }).catch(() => undefined);
}

export function chatBotStyle(color: ContractsTypes.BotFace['color']) {
  // SAFETY: React passes the custom property --bot through style; CSSProperties only lacks its name.
  return { '--bot': COLOR_BY_ID.get(color)?.hex } as CSSProperties;
}

export function chatWaitWhen(wait: ContractsTypes.BotWait, now: number): string {
  const minutes = Math.round(Math.abs(wait.since - now) / 60_000);
  const hours = Math.round(minutes / 60);
  let span = `${Math.round(minutes / 1440)} d`;

  if (minutes < 1) {
    span = 'a moment';
  } else if (minutes < 60) {
    span = `${minutes} min`;
  } else if (minutes < 1440) {
    span = `${hours} h`;
  }

  return wait.since > now ? `in ${span}` : `for ${span}`;
}

export function chatDraftKey(instanceId: string, botId: string, conversationId: number | undefined): string {
  return conversationId === undefined ? `${instanceId}/${botId}` : `${instanceId}/${botId}/${conversationId}`;
}

function chatBrowserOpened(output: string | null): string | null {
  try {
    return output === null ? null : chatBrowserOpenOutput.parse(JSON.parse(output)).tab;
  } catch {
    return null;
  }
}

function chatBrowserShown(input: string): boolean {
  try {
    return chatBrowserOpenInput.parse(JSON.parse(input)).show;
  } catch {
    return false;
  }
}

export function chatTalksAsked(
  talks: ContractsTypes.BotTalk[],
  { instanceId, botId, conversationId }: ContractsTypes.BotTarget,
  messages: ContractsTypes.BotMessage[],
): ContractsTypes.BotTalk[] {
  if (conversationId !== undefined) {
    return [];
  }

  const noted = new Set(messages.flatMap((message) => (message.talk ? [message.talk.deliveryId] : [])));

  return talks
    .filter((talk) => talk.to.instanceId === instanceId && talk.to.botId === botId)
    .filter((talk) => talk.conversationId !== BOT_MAIN_CONVERSATION_ID && !noted.has(talk.deliveryId))
    .sort((left, right) => left.startedAt - right.startedAt);
}

export function chatTalksPlaced(asked: ContractsTypes.BotTalk[], messages: ContractsTypes.BotMessage[]) {
  const before = new Map<string, ContractsTypes.BotTalk[]>();
  const after: ContractsTypes.BotTalk[] = [];

  for (const talk of asked) {
    const next = messages.find((message) => message.at > talk.startedAt);

    if (next) {
      before.set(next.id, [...before.get(next.id) ?? [], talk]);
    } else {
      after.push(talk);
    }
  }

  return { beforeOf: (messageId: string) => before.get(messageId) ?? [], after };
}

export function chatThreadRef(thread: ContractsTypes.BotThread): ChatTypes.ChatThreadRef {
  const owner = thread.side === 'sent' ? thread.other : thread.self;

  return {
    instanceId: owner.instanceId,
    botId: owner.botId,
    conversationId: thread.conversationId,
    botName: owner.name,
    name: thread.name,
  };
}

export function chatTalkToolThread(output: string | null, asked: number | null, otherName: string): { id: number; name: string } | null {
  const found = output === null ? null : /^\[thread [^\]]*\/t-(\d+) · ([^\]]+)\]/u.exec(output);

  if (found) {
    return { id: Number(found[1]), name: found[2] };
  }

  return asked === null ? null : { id: asked, name: otherName };
}

export function chatTalkToolTarget(input: string): { instanceId: string; botId: string; key: string; thread: number | null } | null {
  try {
    const { botId: key, thread: named, context } = chatTalkToolInput.parse(JSON.parse(input));
    const cut = key.indexOf('/');
    const thread = named === undefined || context === 'existing' ? null : /(?:^|\/)t-(\d+)$/u.exec(named.trim());

    return cut > 0 ? { instanceId: key.slice(0, cut), botId: key.slice(cut + 1), key, thread: thread ? Number(thread[1]) : null } : null;
  } catch {
    return null;
  }
}

const CHAT_SPACE_LINK = '#miolo-space=';

export function chatSpaceLinkId(href: string): string | null {
  return /#(?:user-content-)?miolo-space=(.+)$/u.exec(href)?.[1] ?? null;
}

export function chatUsedSpaces(message: ContractsTypes.BotMessage, managed: ContractsTypes.InstanceSummary[]): ContractsTypes.InstanceSummary[] {
  const prefixes = new Set(message.parts.flatMap((part) => (part.type === 'tool' ? [part.tool.name.split('__').at(0) ?? ''] : [])));

  return managed.filter((space) => prefixes.has(space.id));
}

export function chatSpaceLinks(text: string, used: ContractsTypes.InstanceSummary[]): string {
  return used.reduce((linked, space) => {
    const at = linked.indexOf(space.label);
    const before = at > 0 ? linked[at - 1] : '';

    return at < 0 || before === '[' || before === '`' ? linked : `${linked.slice(0, at)}[${space.label}](${CHAT_SPACE_LINK}${space.id})${linked.slice(at + space.label.length)}`;
  }, text);
}

const CHAT_QUIET = '[SILENT]';

export function chatQuietFrom(message: ContractsTypes.BotMessage, previous: ContractsTypes.BotMessage | null | undefined): string | null {
  const text = message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('');

  return message.role === 'assistant' && text.trim().toUpperCase() === CHAT_QUIET ? previous?.from ?? null : null;
}
