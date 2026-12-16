import { trashBy } from '@miolo/contracts';
import { z } from 'zod';
import type { BotTool, makeBotService } from '@miolo/agents';
import type { InstanceSummary } from '@miolo/contracts';
import type * as CoreTypes from '@miolo/core';

export const serviceConnectorIds = z.record(z.string(), z.string()).catch({});

export const serviceActivityLine = z.object({
  at: z.string(),
  bot: z.object({
    instanceId: z.string(),
    botId: z.string(),
    name: z.string(),
  }),
  tool: z.string(),
  summary: z.string(),
  outcome: z.string(),
});

export const serviceRemovalLine = z.object({
  at: z.string(),
  action: z.string(),
  kind: z.string(),
  id: z.string(),
  label: z.string(),
  by: trashBy.optional(),
});

export const servicePackage = z.object({ version: z.string().default('0.0.0') });

export const serviceImportRefusal = z.object({ data: z.object({ fields: z.object({ file: z.object({ message: z.string() }) }) }) });

export type ServiceSpaces = Parameters<typeof makeBotService>[0]['spaces'];

export interface ServiceSpacesParams {
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
  cards: ReturnType<typeof CoreTypes.makeCardService>;
  brain: ReturnType<typeof CoreTypes.makeBrainService>;
  close: (input: Parameters<ServiceSpaces['enable']>[0]) => Promise<void>;
}

export interface ServiceArchiveParams {
  dataDir: string;
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
  bots: ReturnType<typeof makeBotService>;
  secrets: ReturnType<typeof CoreTypes.makeSecretService>;
}

export type ServiceManage = Parameters<typeof makeBotService>[0]['manage'];

export interface ServiceManageParams {
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
  cards: ReturnType<typeof CoreTypes.makeCardService>;
  brain: ReturnType<typeof CoreTypes.makeBrainService>;
  bots: () => ReturnType<typeof makeBotService>;
  dataDir: string;
}

export interface ServiceFilesParams {
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
  token: string;
  isDevice: (key: string) => boolean;
}

export interface ServiceAttachmentsParams {
  bots: ReturnType<typeof makeBotService>;
  token: string;
  isDevice: (key: string) => boolean;
}

export interface ServiceSocketData {
  reqHeaders: Headers;
  deviceHash: string | null;
}

export interface ServiceAccountsParams {
  secrets: ReturnType<typeof CoreTypes.makeSecretService>;
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
}

export const serviceAccountValues = z.record(z.string(), z.json()).catch({});

export interface ServicePushNotice {
  title: string;
  body: string;
  url: string;
  tag: string;
  bot: string | null;
  faceIndex?: number;
}

export interface ServicePushParams {
  list: () => InstanceSummary[];
  send: (notice: ServicePushNotice) => Promise<void>;
}

export type ServiceBotFind = Parameters<ReturnType<typeof CoreTypes.makeInstanceService>['queries']['bot']>[0];

export interface ServiceToolsParams {
  instances: ReturnType<typeof CoreTypes.makeInstanceService>;
  artifacts: ReturnType<typeof CoreTypes.makeArtifactService>;
  media: ReturnType<typeof CoreTypes.makeMediaService>;
  bookmarks: ReturnType<typeof CoreTypes.makeBookmarkService>;
  terminals: ReturnType<typeof CoreTypes.makeTerminalService>;
  modules: ReturnType<typeof CoreTypes.makeModuleService>;
  brain: ReturnType<typeof CoreTypes.makeBrainService>;
  notes: ReturnType<typeof CoreTypes.makeNoteService>;
  later: ServiceLater;
}

export interface ServiceLater {
  workflowTools: () => BotTool[];
}

export interface ServiceReviveParams {
  dataDir: string;
  reload: (id: string) => Promise<string | null>;
}

export interface ServiceWebBody {
  bytes: Uint8Array<ArrayBuffer>;
  type: string;
}

export interface ServiceWebLoaded extends ServiceWebBody {
  tag: string;
  packed: Uint8Array<ArrayBuffer> | null;
}
