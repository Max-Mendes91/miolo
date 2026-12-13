import { Type } from 'typebox';
import { z } from 'zod';
import type { Context } from '@earendil-works/chord/context';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export type BackgroundStatus = 'running' | 'done' | 'failed' | 'stopped' | 'timeout' | 'restarted';

export interface BackgroundRecord extends PiDurableTypes.JsonObject {
  id: string;
  command: string;
  log: string;
  startedAt: number;
  deadline: number;
  status: BackgroundStatus;
  exitCode: number | null;
  endedAt: number | null;
}

export interface BackgroundDocument extends PiDurableTypes.JsonObject {
  commands: BackgroundRecord[];
}

export const backgroundToolRun = z.object({
  command: z.string().min(1).describe('The command, as you would give it to your shell tool'),
  minutes: z.number().int().min(1).max(120).optional().describe('Stop it after this many minutes: 30 when left out, at most 120'),
}).strict();

export const backgroundToolStop = z.object({ id: z.string().min(1).describe('The id shell_background gave') }).strict();

export const backgroundToolRunParameters = Type.Unsafe<z.infer<typeof backgroundToolRun>>(z.toJSONSchema(backgroundToolRun));

export const backgroundToolStopParameters = Type.Unsafe<z.infer<typeof backgroundToolStop>>(z.toJSONSchema(backgroundToolStop));

export interface BackgroundDeps {
  key: string;
  dir: string;
  env: Record<string, string>;
  harness: () => PiDurableTypes.Harness;
  conversation: (conversationId: PiDurableTypes.ConversationId) => Promise<PiDurableTypes.Conversation>;
}

export interface BackgroundStart {
  command: string;
  cwd: string;
  env: Record<string, string>;
  log: string;
  ms: number;
  onEnd: (status: BackgroundStatus, exitCode: number | null) => void;
}

export interface BackgroundEndParams {
  conversationId: PiDurableTypes.ConversationId;
  id: string;
  status: BackgroundStatus;
  exitCode: number | null;
  context: Context;
}
