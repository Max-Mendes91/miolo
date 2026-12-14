import { z } from 'zod';
import { BOT_GLOBAL_INSTRUCTIONS_MAX } from './bot.types';
import { dockSettings } from './dock.types';
import { noteQuickSettings } from './note.types';

export const systemOpenInput = z.object({
  url: z.url({ protocol: /^https?$/u }),
});

export const systemOpenFileInput = z.object({
  url: z.string().startsWith('/files/').max(2000),
  show: z.boolean(),
});

export type SystemOpenFileInput = z.infer<typeof systemOpenFileInput>;

export const systemChangeResult = z.void();

export type SystemOpenInput = z.infer<typeof systemOpenInput>;

export const systemNoticeMessage = z.object({
  notice: z.object({
    title: z.string().min(1).max(120),
    body: z.string().max(300),
    silent: z.boolean().default(true),
    open: z.object({ instanceId: z.string().max(200), botId: z.string().max(200) }).optional(),
  }),
});

export const systemNotices = z.object({
  on: z.boolean().default(true),
  questions: z.boolean().default(true),
  finished: z.boolean().default(true),
  sound: z.boolean().default(true),
});

export type SystemNotices = z.infer<typeof systemNotices>;

export type SystemNoticeMessage = z.infer<typeof systemNoticeMessage>;

export const systemInfo = z.object({
  dataDir: z.string(),
  version: z.string(),
  modules: z.array(z.string()),
  startAtLogin: z.boolean(),
  startAtLoginSupported: z.boolean(),
  browserHome: z.string(),
  customModules: z.object({ saved: z.boolean(), running: z.boolean() }),
  notices: systemNotices,
  dock: dockSettings,
  quickNote: noteQuickSettings,
});

export const SYSTEM_BROWSER_HOME = 'https://www.google.com';

export const systemBrowserHomeInput = z.object({ url: z.url({ protocol: /^https?$/u }) });

export type SystemBrowserHomeInput = z.infer<typeof systemBrowserHomeInput>;

export const systemBotInstructions = z.object({
  text: z.string(),
  used: z.number().int(),
  total: z.number().int(),
});

export type SystemBotInstructions = z.infer<typeof systemBotInstructions>;

export const systemBotInstructionsInput = z.object({ text: z.string().max(BOT_GLOBAL_INSTRUCTIONS_MAX) });

export type SystemBotInstructionsInput = z.infer<typeof systemBotInstructionsInput>;

export const systemStartInput = z.object({ on: z.boolean() });

export type SystemInfo = z.infer<typeof systemInfo>;

export type SystemStartInput = z.infer<typeof systemStartInput>;

export const SYSTEM_WINDOW_FILE = 'window.json';

export const systemWindowFrame = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const systemWindowFile = z.object({
  webData: z.array(z.string()).default([]),
  frame: systemWindowFrame.optional(),
});

export const systemStorageInput = z.object({ fresh: z.boolean().default(false) });

const systemBytes = z.number().int().nonnegative();

export const systemStorage = z.object({
  measuredAt: z.number().int(),
  free: systemBytes.nullable(),
  total: systemBytes,
  kinds: z.object({
    chats: systemBytes,
    files: systemBytes,
    browser: systemBytes,
    spaces: systemBytes,
    artifacts: systemBytes,
    modules: systemBytes,
    memory: systemBytes,
    tools: systemBytes,
    other: systemBytes,
  }),
  spaces: z.array(z.object({
    instanceId: z.string(),
    size: systemBytes,
    bots: z.array(z.object({
      botId: z.string(),
      size: systemBytes,
      drafts: systemBytes,
    })),
  })),
  files: z.array(z.object({
    instanceId: z.string(),
    fileId: z.string(),
    name: z.string(),
    botName: z.string(),
    size: systemBytes,
  })),
});

export const systemFreed = z.object({ freed: systemBytes });

export type SystemStorage = z.infer<typeof systemStorage>;

export type SystemStorageInput = z.input<typeof systemStorageInput>;

export type SystemFreed = z.infer<typeof systemFreed>;

export type SystemStorageKind = keyof SystemStorage['kinds'];

export type SystemWindowFrame = z.infer<typeof systemWindowFrame>;

export type SystemWindowFile = z.infer<typeof systemWindowFile>;
