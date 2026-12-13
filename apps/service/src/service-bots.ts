import { BOT_CACHE_FOLDER } from '@miolo/agents';
import { join } from 'node:path';
import { SERVICE_DRAFTS_ROUND_MS } from './service.constants';
import type { makeBotService } from '@miolo/agents';
import type * as CoreTypes from '@miolo/core';

export function serviceCardBots(instances: ReturnType<typeof CoreTypes.makeInstanceService>, bots: () => ReturnType<typeof makeBotService>) {
  return (instanceId: string) => instances.queries.bots(instanceId).map(({ id, values }) => ({
    id,
    name: values.name,
    face: values.face,
    backdrop: values.backdrop,
    voice: values.voice,
    on: values.on,
    busy: bots().queries.busy({ instanceId, botId: id }),
    ...bots().queries.asking({ instanceId, botId: id }),
    answeredAt: bots().queries.answeredAt({ instanceId, botId: id }),
    spaces: values.spaces.filter((spaceId) => spaceId !== instanceId),
    managesSpaces: values.managesSpaces,
    alwaysNotify: values.alwaysNotify,
    heavyDrafts: bots().queries.heavyDrafts({ instanceId, botId: id }),
    place: instances.queries.botPlace({ instanceId, botId: id }),
  }));
}

export function serviceBotDirs(dataDir: string) {
  return { runtimesDir: join(dataDir, 'runtimes'), cacheDir: join(dataDir, BOT_CACHE_FOLDER) };
}

export function serviceDraftsStart(
  instances: ReturnType<typeof CoreTypes.makeInstanceService>,
  bots: ReturnType<typeof makeBotService>,
  cards: ReturnType<typeof CoreTypes.makeCardService>,
) {
  const round = async () => {
    await bots.actions.draftsRound();
    new Set(instances.queries.allBots().map(({ instanceId }) => instanceId)).forEach((instanceId) => cards.actions.botsChanged(instanceId));
  };

  void round();
  setInterval(() => void round(), SERVICE_DRAFTS_ROUND_MS);
}
