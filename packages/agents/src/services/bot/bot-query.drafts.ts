import { botDraftsLargest } from './bot-drafts.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotDrafts } from '@miolo/contracts';

export async function botQueryDrafts(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotDrafts> {
  return { largest: await botDraftsLargest(botTarget(deps, params).dir) };
}
