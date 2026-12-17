import { mediaActionRemove } from './media-action.remove';
import { mediaActionRemoveMany } from './media-action.remove-many';
import { mediaActionSave } from './media-action.save';
import { mediaQueryRead } from './media-query.read';
import { mediaQueryTools } from './media-query.tools';
import { mediaFound } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeMediaService(deps: MediaTypes.MediaServiceDeps) {
  return {
    actions: {
      remove: (input: ContractsTypes.MediaTarget) => mediaActionRemove(deps, input),
      removeMany: (input: ContractsTypes.MediaManyTarget) => mediaActionRemoveMany(deps, input),
      save: (input: ContractsTypes.MediaTarget) => mediaActionSave(deps, input),
    },
    queries: {
      list: ({ instanceId }: ContractsTypes.InstanceTarget) => mediaFound(deps, instanceId).map(({ file }) => file),
      read: (input: ContractsTypes.MediaTarget) => mediaQueryRead(deps, input),
      tools: (params: MediaTypes.MediaToolsParams) => mediaQueryTools(deps, params),
    },
  };
}

export type MediaService = ReturnType<typeof makeMediaService>;
