import { existsSync } from 'node:fs';
import { mediaFound, mediaRemoveFound } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function mediaActionRemoveMany(deps: MediaTypes.MediaServiceDeps, { instanceId, fileIds }: ContractsTypes.MediaManyTarget) {
  const available = new Map(mediaFound(deps, instanceId).reverse().map((item) => [item.file.id, item]));

  const failedIds = [...new Set(fileIds)].filter((id) => {
    const file = available.get(id);

    if (!file || !existsSync(file.path)) {
      return true;
    }

    try {
      mediaRemoveFound(file);
      return false;
    } catch {
      return true;
    }
  });

  return { failedIds };
}
