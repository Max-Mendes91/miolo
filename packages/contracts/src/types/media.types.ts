import { z } from 'zod';
import { instanceTarget } from './instance.types';

export const MEDIA = {
  bytesMax: 10 * 1024 * 1024,
  recentMs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const mediaRecord = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(255),
  mediaType: z.string().min(1),
  size: z.number().int().nonnegative().max(MEDIA.bytesMax),
  by: z.string().min(1),
  at: z.number(),
});

export const mediaFile = mediaRecord.omit({ by: true }).extend({
  by: z.enum(['owner', 'bot']),
  botId: z.string(),
  botName: z.string(),
});

export const mediaList = z.array(mediaFile);

export const mediaTarget = instanceTarget.extend({ fileId: z.uuid() });

export const mediaManyTarget = instanceTarget.extend({ fileIds: z.array(z.uuid()).min(1) });
export const mediaManyResult = z.object({ failedIds: z.array(z.uuid()) });

export const mediaData = mediaFile.extend({ data: z.string() });

export const mediaChangeResult = z.void();

export const mediaSaved = z.object({ path: z.string() });

export type MediaRecord = z.infer<typeof mediaRecord>;
export type MediaFile = z.infer<typeof mediaFile>;
export type MediaTarget = z.infer<typeof mediaTarget>;
export type MediaManyTarget = z.infer<typeof mediaManyTarget>;
export type MediaData = z.infer<typeof mediaData>;
export type MediaSaved = z.infer<typeof mediaSaved>;
