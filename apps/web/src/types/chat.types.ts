import { botSettingLink } from '@miolo/contracts';
import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';

export interface ChatRevealTarget {
  text: string | null;
  finishedId: string | null;
}

export type ChatBlock =
  | { kind: 'text' | 'failure'; index: number; text: string }
  | { kind: 'tools'; index: number; tools: ContractsTypes.BotToolCall[] };

export interface ChatTraceRange {
  conversationId?: number;
  from: number;
  to: number;
  tools: ContractsTypes.BotToolCall[];
}

export interface ChatComposerHandle {
  quote: (text: string) => void;
  focus: () => void;
}

export interface ChatThreadRef {
  instanceId: string;
  botId: string;
  conversationId: number;
  botName: string;
  name: string;
}

export interface ChatThreads {
  open: (thread: ChatThreadRef, isWriting: boolean) => void;
  talks: ContractsTypes.BotTalk[];
}

export interface ChatMentionBot {
  instanceId: string;
  botId: string;
  name: string;
}

export interface ChatMentionLists {
  bots: ChatMentionBot[];
  skills: string[];
  own: ContractsTypes.BotConversation[];
  others: Map<string, ContractsTypes.BotConversation[]>;
}

export interface ChatMentions {
  lists: ChatMentionLists;
  watch: (draft: string) => void;
}

export interface ChatSuggestion {
  key: string;
  label: string;
  note: string;
  insert: string;
  command: ContractsTypes.BotCommand | null;
}

export type ChatPaneUse =
  | { id: string; pane: 'web'; tab: string }
  | { id: string; pane: 'terminal' }
  | { id: string; pane: 'artifact'; artifact: ContractsTypes.ArtifactSummary };

export const chatQuestionInput = z.object({ text: z.string(), choices: z.array(z.string()).default([]) });

export const chatSkillRead = z.object({ path: z.string().endsWith('/SKILL.md') });

export const chatSettingOutput = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The tool output is not JSON' });

    return z.NEVER;
  }
}).pipe(botSettingLink);

export interface ChatSecretSave {
  name: string;
  hosts: string[];
  value: string;
  scope: 'space' | 'bot';
}

export const chatImageSource = z.string().min(1);

export const chatBrowserOpenInput = z.object({ show: z.boolean().default(false) });

export const chatBrowserOpenOutput = z.object({ tab: z.string() });

export const chatTalkToolInput = z.object({
  botId: z.string(),
  thread: z.string().optional(),
  context: z.string().optional(),
});

export interface ChatSpaces {
  managed: ContractsTypes.InstanceSummary[];
  shownId: string | null;
  onShow: (instanceId: string) => void;
}

export const chatThreadTabsSaved = z.array(z.number().int().positive()).catch([]);

export interface ChatThreadTabsChat {
  activeId: number | null;
  conversations: ContractsTypes.BotConversation[];
  open: (conversationId: number) => void;
}
