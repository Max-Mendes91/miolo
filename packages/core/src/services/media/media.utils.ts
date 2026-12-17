import { ATTACHMENT_FOLDER, ATTACHMENT_RECORD } from '@miolo/agents';
import { MEDIA, mediaFile, mediaRecord } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { instanceBotDir } from '../instance/instance.utils';
import type * as MediaTypes from '../../types/media.types';
import type { MediaRecord } from '@miolo/contracts';

function mediaFolders(root: string): string[] {
  return existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => join(root, entry.name)) : [];
}

function mediaRecordOf(conversation: string, folder: string, id: string): MediaRecord | null {
  const record = join(conversation, `${id}${ATTACHMENT_RECORD}`);

  if (existsSync(record)) {
    try {
      const parsed = mediaRecord.safeParse(JSON.parse(readFileSync(record, 'utf8')));

      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  const [name] = readdirSync(folder);

  if (!name) {
    return null;
  }

  const stat = statSync(join(folder, name));

  return { id, name, mediaType: Bun.file(join(folder, name)).type.split(';')[0] ?? 'application/octet-stream', size: stat.size, by: 'owner', at: stat.mtimeMs };
}

export function mediaFound(deps: MediaTypes.MediaServiceDeps, instanceId: string): MediaTypes.MediaFound[] {
  const dir = deps.dirOf(instanceId);

  if (!dir) {
    throw new Errors.NOT_FOUND({ resource: 'space', resourceId: instanceId });
  }

  return deps.botsOf(instanceId)
    .flatMap((bot) => mediaFolders(join(instanceBotDir(dir, bot.id), ATTACHMENT_FOLDER)).map((conversation) => ({ bot, conversation })))
    .flatMap(({ bot, conversation }) => mediaFolders(conversation).flatMap((folder) => {
      const id = folder.slice(conversation.length + 1);
      const record = mediaRecordOf(conversation, folder, id);

      const file = record ? mediaFile.safeParse({
        ...record,
        by: record.by === 'owner' ? 'owner' : 'bot',
        botId: bot.id,
        botName: bot.name,
      }) : null;

      return file?.success && file.data.size <= MEDIA.bytesMax && basename(file.data.name) === file.data.name ? [{
        file: file.data,
        path: join(folder, file.data.name),
        folder,
        record: join(conversation, `${id}${ATTACHMENT_RECORD}`),
      }] : [];
    }))
    .sort((left, right) => right.file.at - left.file.at);
}

export function mediaFind(deps: MediaTypes.MediaServiceDeps, instanceId: string, fileId: string): MediaTypes.MediaFound {
  const found = mediaFound(deps, instanceId).find((item) => item.file.id === fileId);

  if (!found || !existsSync(found.path)) {
    throw new Errors.NOT_FOUND({ resource: 'file', resourceId: fileId });
  }

  return found;
}

export function mediaRemoveFound({ folder, record }: MediaTypes.MediaFound): void {
  rmSync(folder, { recursive: true, force: true });
  rmSync(record, { force: true });
}
