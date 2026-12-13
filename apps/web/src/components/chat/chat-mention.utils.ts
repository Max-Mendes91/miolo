import type * as ChatTypes from '../../types/chat.types';
import type * as ContractsTypes from '@miolo/contracts';

const CHAT_MENTION_MAX = 8;

const CHAT_MENTION_BOT_PATTERN = /^@([^\s/]+)\/([^\s]*)$/u;

function chatMentionName(conversation: ContractsTypes.BotConversation, all: ContractsTypes.BotConversation[]): string {
  const isRepeated = all.some((other) => other.id !== conversation.id && other.name === conversation.name);

  return isRepeated ? `${conversation.name} (t-${conversation.id})` : conversation.name;
}

export function chatMentionBotTyped(draft: string, bots: ChatTypes.ChatMentionBot[]): ChatTypes.ChatMentionBot | null {
  const token = /(?:^|\s)(@[^\s]*)$/u.exec(draft)?.[1] ?? '';
  const typed = CHAT_MENTION_BOT_PATTERN.exec(token)?.[1]?.toLowerCase();

  return bots.find((bot) => bot.name.toLowerCase() === typed) ?? null;
}

function chatMentionStarts(conversations: ContractsTypes.BotConversation[], typed: string) {
  return conversations.filter((conversation) => chatMentionName(conversation, conversations).toLowerCase().startsWith(typed));
}

export function chatMentionSuggestions(draft: string, token: string, lists: ChatTypes.ChatMentionLists): ChatTypes.ChatSuggestion[] {
  const before = draft.slice(0, -token.length);
  const bot = chatMentionBotTyped(draft, lists.bots);

  if (bot) {
    const all = lists.others.get(bot.name) ?? [];
    const typed = CHAT_MENTION_BOT_PATTERN.exec(token)?.[2]?.toLowerCase() ?? '';

    return chatMentionStarts(all, typed).slice(0, CHAT_MENTION_MAX).map((conversation) => {
      const label = `@${bot.name}/${chatMentionName(conversation, all)}`;

      return { key: `${bot.name}/t-${conversation.id}`, label, note: `${bot.name}'s chat`, insert: `${before}${label} `, command: null };
    });
  }

  const typed = token.slice(1).toLowerCase();

  const bots = lists.bots.filter(({ name }) => name.toLowerCase().startsWith(typed)).map(({ name }) => ({
    key: name, label: `@${name}`, note: 'Ask this bot', insert: `${before}@${name} `, command: null,
  }));

  const own = chatMentionStarts(lists.own, typed).map((conversation) => {
    const label = `@${chatMentionName(conversation, lists.own)}`;
    const note = conversation.thread ? `Thread with ${conversation.thread.other.name}` : 'Read this chat';

    return { key: `t-${conversation.id}`, label, note, insert: `${before}${label} `, command: null };
  });

  return [...bots, ...own].slice(0, CHAT_MENTION_MAX);
}

function chatMentionIn(text: string, mention: string): boolean {
  return text.split(mention).slice(1).some((after) => !/^[^\s.,;:!?)'’]/u.test(after));
}

export function chatMentionNotes(text: string, lists: ChatTypes.ChatMentionLists): string {
  const asked = lists.bots.filter(({ name }) => chatMentionIn(text, `@${name}`)).map(({ name }) => `(The owner mentions @${name}: ask that bot with bot_ask.)`);

  const own = lists.own.filter((conversation) => chatMentionIn(text, `@${chatMentionName(conversation, lists.own)}`)).map((conversation) => {
    const name = conversation.name;

    return `(The owner points to your conversation "${name}" (id ${conversation.id}): read it with bot_history and conversationId ${conversation.id}. Do not write there.)`;
  });

  const others = [...lists.others].flatMap(([bot, all]) => all.filter((conversation) => chatMentionIn(text, `@${bot}/${chatMentionName(conversation, all)}`)).map((conversation) => {
    const ref = `${bot}/t-${conversation.id}`;

    return `(The owner points to ${bot}'s conversation "${conversation.name}" ("${ref}"): read it with bot_read, or talk there with bot_ask or bot_message and thread "${ref}", as the owner asks.)`;
  }));

  const used = lists.skills.filter((name) => text.includes(`$${name}`)).map((name) => `(Use the skill "${name}".)`);

  return [...asked, ...own, ...others, ...used].join('\n');
}
