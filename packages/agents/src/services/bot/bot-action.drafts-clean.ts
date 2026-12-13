import { Errors } from '@miolo/errors';
import { botDraftsClean, botDraftsMeasure, botDraftsWarnedWrite, botDraftsWorking } from './bot-drafts.utils';
import { botToolKey } from './bot-tool.utils';
import { botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionDraftsClean(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<number> {
  const target = botTarget(deps, params);

  if (botDraftsWorking(deps, params)) {
    throw new Errors.CONFLICT({ internal: `Wait until ${target.name} finishes: it may be using its drafts.` });
  }

  const freed = await botDraftsClean(target.dir, null);

  deps.heavyDrafts.delete(botToolKey(params));
  await botDraftsWarnedWrite(target.dir, await botDraftsMeasure(target.dir));

  return freed;
}
