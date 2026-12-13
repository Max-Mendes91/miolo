import { botStorageChats, botStorageParts } from './bot-storage.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotStorage } from '@miolo/contracts';

export async function botQueryStorage(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<Omit<BotStorage, 'artifacts'>> {
  const { dir } = botTarget(deps, params);

  const [parts, chats] = await Promise.all([
    botStorageParts(dir),
    botStorageChats(deps, params),
  ]);

  const weight = chats.reduce((total, chat) => total + chat.weight, 0);

  return {
    ...parts,
    chats: chats.map(({ name, at, weight: part }) => ({
      name,
      at,
      size: weight === 0 ? 0 : Math.round(parts.chatHistory * part / weight),
    })),
  };
}
