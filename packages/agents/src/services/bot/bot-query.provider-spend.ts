import { botQueryUsage } from './bot-query.usage';
import { BOT_PROVIDER_SPEND_DAYS, BOT_PROVIDER_SPEND_EVERY_MS, BOT_USAGE_MEASURES } from './bot.constants';
import type { BotServiceDeps } from '../../types/bot.types';
import type * as ContractsTypes from '@miolo/contracts';

export function botQueryProviderSpend(deps: BotServiceDeps): Map<string, ContractsTypes.UsageMeasure> {
  if (Date.now() < deps.providerSpend.next) {
    return deps.providerSpend.value;
  }

  const value = new Map<string, ContractsTypes.UsageMeasure>();

  for (const { provider, usage } of botQueryUsage(deps, { days: BOT_PROVIDER_SPEND_DAYS, offset: 0 }).models) {
    const total = value.get(provider) ?? { calls: 0, tokens: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, priced: 0 };

    for (const key of BOT_USAGE_MEASURES) {
      total[key] += usage[key];
    }

    value.set(provider, total);
  }

  deps.providerSpend = { next: Date.now() + BOT_PROVIDER_SPEND_EVERY_MS, value };

  return value;
}
