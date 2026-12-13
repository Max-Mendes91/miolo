import { botDraftsWarnedWrite } from './bot-drafts.utils';
import { botToolKey } from './bot-tool.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionDraftsSeen(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<void> {
  const key = botToolKey(params);
  const bytes = deps.heavyDrafts.get(key);

  if (bytes === undefined) {
    return;
  }

  deps.heavyDrafts.delete(key);
  await botDraftsWarnedWrite(botTarget(deps, params).dir, bytes);
}
