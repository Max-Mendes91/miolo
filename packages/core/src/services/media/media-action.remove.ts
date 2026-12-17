import { mediaFind, mediaRemoveFound } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function mediaActionRemove(deps: MediaTypes.MediaServiceDeps, { instanceId, fileId }: ContractsTypes.MediaTarget): void {
  mediaRemoveFound(mediaFind(deps, instanceId, fileId));
}
