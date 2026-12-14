import { BACKUP_SCHEDULE_DEFAULT, backupLast, backupSchedule, BOT_COLORS, botModel, botSecretRule, botSettings, brainLook, dockSettings, INSTANCE_REFRESH_MINUTES, instancePeek, instancePlace, instanceTint, judgeRules, judgeSource, noteQuickSettings, providerCloseMemoryInput, systemNotices, todoPlans, trashBy, voiceSettings, webSearchSource } from '@miolo/contracts';
import { z } from 'zod';

export const configNoSpaceBot = botSettings.extend({ place: instancePlace.optional() });

const configSavedBots = z.record(z.string(), z.json()).default({});

const configUnreadBots = z.record(z.string(), z.object({ saved: z.json(), reason: z.string() })).default({});

export const configSaved = z.looseObject({
  instances: z.array(z.looseObject({ bots: configSavedBots })).default([]),
  bots: configSavedBots,
});

const configInstanceSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/u),
  module: z.string(),
  label: z.string().optional(),
  enabled: z.boolean().default(true),
  settings: z.record(z.string(), z.unknown()).default({}),
  place: instancePlace.optional(),
  peek: instancePeek.optional().catch(undefined),
  isPeekOn: z.boolean().optional(),
  folder: z.string().optional(),
  colour: z.enum(BOT_COLORS).optional().catch(undefined),
  tint: instanceTint.optional().catch(undefined),
  isTintOn: z.boolean().optional().catch(undefined),
  refreshMinutes: z.number().int().min(INSTANCE_REFRESH_MINUTES.min).max(INSTANCE_REFRESH_MINUTES.max).optional().catch(undefined),
  bots: z.record(z.string(), botSettings).default({}),
  unreadBots: configUnreadBots,
  secrets: z.array(botSecretRule).default([]),
});

export const configTrashPending = z.array(z.object({ from: z.string(), to: z.string() })).catch([]);

const configTrashShared = {
  removedAt: z.number(),
  by: trashBy,
  secretInstanceId: z.string(),
  secretKeys: z.array(z.string()),
};

export const configTrashEntry = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('space'),
    ...configTrashShared,
    instance: configInstanceSchema,
  }),
  z.object({
    kind: z.literal('bot'),
    ...configTrashShared,
    instanceId: z.string(),
    spaceLabel: z.string(),
    botId: z.string(),
    bot: configNoSpaceBot,
  }),
]);

const configCopyPath = z.string().refine((path) => path.split('/').every((part) => part.length > 0 && part !== '.' && part !== '..' && !/[\\:\0]/u.test(part)));

const configCopyFile = z.object({
  path: configCopyPath,
  size: z.number(),
  sha256: z.string(),
});

export const configCopyManifest = z.object({
  format: z.literal(1),
  kind: z.literal('miolo'),
  mioloVersion: z.string(),
  createdAt: z.iso.datetime(),
  keys: configCopyFile.omit({ path: true }).nullable().default(null),
  files: z.array(configCopyFile),
  scheduledBy: z.string().optional(),
});

export const configCopies = z.object({
  schedule: backupSchedule.catch(BACKUP_SCHEDULE_DEFAULT),
  owner: z.string().min(1).optional().catch(undefined),
  last: backupLast.nullable().catch(null),
  lastGoodAt: z.number().catch(0),
});

const configCopyPeekBots = z.record(z.string(), z.looseObject({ name: z.string() })).default({});

export const configCopyPeek = z.looseObject({
  instances: z.array(z.looseObject({
    module: z.string(),
    label: z.string().optional(),
    bots: configCopyPeekBots,
  })).default([]),
  bots: configCopyPeekBots,
});

export const configKeysLocked = z.object({
  cost: z.number().int().min(2 ** 14).max(2 ** 20),
  salt: z.base64(),
  iv: z.base64(),
  tag: z.base64(),
  data: z.base64(),
});

export const configKeysOpen = z.object({
  secrets: z.array(z.object({
    instanceId: z.string(),
    key: z.string(),
    value: z.string(),
  })),
  providers: z.string().nullable(),
});

export const configRestoreRequest = z.object({
  from: z.string(),
  at: z.number(),
  undo: z.array(z.object({ instanceId: z.string(), key: z.string() })).default([]),
});

export const configArchive = z.object({
  format: z.literal(1),
  kind: z.literal('space'),
  mioloVersion: z.string(),
  exportedAt: z.iso.datetime(),
  module: z.object({ id: z.string(), version: z.string() }),
  space: configInstanceSchema,
  chats: z.boolean(),
  bots: z.record(z.string(), todoPlans).default({}),
});

export const configSchema = z.object({
  moduleDirs: z.array(z.string()).default([]),
  instances: z.array(configInstanceSchema).default([]),
  bots: z.record(z.string(), configNoSpaceBot).default({}),
  unreadBots: configUnreadBots,
  defaultModel: botModel.optional(),
  backgroundModel: botModel.optional(),
  closeMemory: providerCloseMemoryInput.shape.closeMemory.optional(),
  welcomedAt: z.number().optional(),
  welcomeStartedAt: z.number().optional(),
  browserHome: z.url({ protocol: /^https?$/u }).optional(),
  botInstructions: z.string().default(''),
  notices: systemNotices.optional(),
  dock: dockSettings.optional().catch(undefined),
  quickNote: noteQuickSettings.optional().catch(undefined),
  customModulesEnabled: z.boolean().default(false),
  moduleExamples: z.array(z.string()).default([]),
  voice: voiceSettings.optional().catch(undefined),
  webSearch: z.object({ source: webSearchSource }).optional().catch(undefined),
  judge: z.object({ source: judgeSource.nullable(), rules: judgeRules.catch([]).default([]) }).optional().catch(undefined),
  piLogins: z.boolean().default(false),
  brainLook: brainLook.optional().catch(undefined),
});

export type Config = z.infer<typeof configSchema>;

export type ConfigInstance = z.infer<typeof configInstanceSchema>;

export type ConfigArchive = z.infer<typeof configArchive>;

export type ConfigCopyManifest = z.infer<typeof configCopyManifest>;

export type ConfigCopies = z.infer<typeof configCopies>;

export type ConfigRestoreRequest = z.infer<typeof configRestoreRequest>;

export type ConfigKeysOpen = z.infer<typeof configKeysOpen>;

export type ConfigSavedBots = z.infer<typeof configSavedBots>;

export type ConfigUnreadBots = Config['unreadBots'];

export interface ConfigServiceDeps {
  dataDir: string;
}
