import { botDraftsClean, botDraftsMeasure, botDraftsWarnedRead, botDraftsWarnedWrite, botDraftsWorking } from './bot-drafts.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_DRAFTS_KEPT_MS, BOT_DRAFTS_WARN_STEP } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';

export async function botActionDraftsRound(deps: BotTypes.BotServiceDeps): Promise<void> {
  const found = await Promise.all(deps.all().map(async (params) => {
    const target = deps.find(params);

    if (!target) {
      return null;
    }

    if (target.draftsAutoClean && !botDraftsWorking(deps, params)) {
      await botDraftsClean(target.dir, Date.now() - BOT_DRAFTS_KEPT_MS);
    }

    const [bytes, warned] = await Promise.all([
      botDraftsMeasure(target.dir),
      botDraftsWarnedRead(target.dir),
    ]);

    if (bytes < warned) {
      await botDraftsWarnedWrite(target.dir, bytes);
    }

    return { key: botToolKey(params), bytes: bytes >= warned + BOT_DRAFTS_WARN_STEP ? bytes : null };
  }));

  found.forEach((bot) => {
    if (bot?.bytes) {
      deps.heavyDrafts.set(bot.key, bot.bytes);
    } else if (bot) {
      deps.heavyDrafts.delete(bot.key);
    }
  });
}
