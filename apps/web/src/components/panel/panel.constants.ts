import type * as ContractsTypes from '@miolo/contracts';

export const PANEL_PERMISSIONS = {
  'read-only': { title: 'Read only', note: 'Looks, never changes anything' },
  ask: { title: 'Ask', note: 'Asks you before each change' },
  auto: { title: 'Auto', note: 'Writes what you asked for and asks about the rest. Jev, a judge you set up in Settings, AI, decides which is which; until then it asks before each change, like Ask' },
  full: { title: 'Full access', note: 'Asks only before it makes or changes bots and spaces, turns on a module, or runs a command that touches keys and logins' },
  bypass: { title: 'Bypass', note: 'Never asks, not even for bots, spaces, modules or commands that touch keys and logins, except for commands that change the computer\'s settings and opening a terminal. It still never reads your keys' },
} satisfies Record<ContractsTypes.BotPermission, { title: string; note: string }>;

export const PANEL_MODULE_SCOPES = {
  off: { title: 'None', note: 'Changes no module' },
  own: { title: 'Its spaces\' modules', note: 'Fixes the card and Board of the spaces it works in, and no other module. Every file it writes asks you first' },
  all: { title: 'All modules', note: 'Builds new modules and changes any module made outside Miolo. Every file it writes asks you first' },
} satisfies Record<ContractsTypes.BotModuleScope, { title: string; note: string }>;

export const PANEL_SKILL_LEARNING = {
  ask: { title: 'Ask first', note: 'When it learns how you like a kind of task done, it asks before keeping it as a skill' },
  auto: { title: 'Save on its own', note: 'Keeps what it learns as a skill and tells you, with Undo' },
  off: { title: 'Off', note: 'Learns no skills' },
} satisfies Record<ContractsTypes.BotSkillLearning, { title: string; note: string }>;

export const PANEL_SKILL_SOURCES = {
  bot: 'This bot\'s own',
  learned: 'Learned',
  computer: 'Shared with other apps on this computer',
  miolo: 'Comes with Miolo',
} satisfies Record<ContractsTypes.BotSkillEntry['source'], string>;

export const PANEL_COMPUTER_PANES = {
  accessibility: { title: 'Needs Accessibility', note: 'macOS: switch on Miolo under Privacy & Security → Accessibility, then quit and reopen Miolo' },
  screen: { title: 'Needs Screen Recording', note: 'macOS: switch on Miolo under Privacy & Security → Screen & System Audio Recording, then quit and reopen Miolo' },
} satisfies Record<ContractsTypes.BotComputerStatus['missing'][number], { title: string; note: string }>;

export const PANEL_WHEN_BUSY = {
  followUp: { title: 'Wait in line', note: 'Your message waits until it finishes' },
  steer: { title: 'Steer', note: 'It reads your message at its next step' },
  interrupt: { title: 'Interrupt', note: 'It stops and answers your message' },
} satisfies Record<ContractsTypes.BotWhenBusy, { title: string; note: string }>;

export const PANEL_COMPACT_SHARES = [0.2, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9] as const;

export const PANEL_THINKING_LABELS = {
  off: 'Off',
  low: 'Low',
  medium: 'Med',
  high: 'High',
} satisfies Record<ContractsTypes.BotThinking, string>;

export const PANEL_DRAFTS_TEMP = 'tmp';

export const PANEL_DRAFTS_TEMP_LABEL = 'Temporary files';
