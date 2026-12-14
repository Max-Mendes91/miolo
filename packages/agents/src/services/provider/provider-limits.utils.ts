import { providerLimitWindow } from '../../types/provider.types';
import type * as ProviderTypes from '../../types/provider.types';
import type * as ContractsTypes from '@miolo/contracts';

function providerLimitsTitle(text: string): string {
  return text.replace(/[_-]+/g, ' ').trim().replace(/^./, (first) => first.toUpperCase());
}

export function providerLimitsClaude(usage: ProviderTypes.ProviderClaudeUsage): ProviderTypes.ProviderLimitsReading {
  const providerLimitsWindowRead = (key: string) => {
    const window = providerLimitWindow.safeParse(usage[key]);

    return window.success
      ? { usedPercent: window.data.utilization, resetsAt: window.data.resets_at ? Date.parse(window.data.resets_at) : null }
      : null;
  };

  const windows = ([['5h', providerLimitsWindowRead('five_hour')], ['week', providerLimitsWindowRead('seven_day')]] as const)
    .flatMap(([label, window]) => (window ? [{ label, ...window }] : []));

  const models = Object.keys(usage).flatMap((key) => {
    const model = /^seven_day_(.+)$/.exec(key)?.[1];
    const window = model ? providerLimitsWindowRead(key) : null;

    return model && window
      ? [{ name: model === 'omelette' ? 'Design' : providerLimitsTitle(model), period: 'weekly' as const, ...window }]
      : [];
  });

  return { windows, models, plan: null, resets: null };
}

export function providerLimitsClaudeProfile(profile: ProviderTypes.ProviderClaudeProfile) {
  let plan: string | null = null;

  if (profile.account.has_claude_max) {
    plan = 'Max';
  } else if (profile.account.has_claude_pro) {
    plan = 'Pro';
  }

  return { email: profile.account.email, plan };
}

const providerLimitsCodexReading = (window: ProviderTypes.ProviderCodexWindow) => (window
  ? { usedPercent: window.used_percent, resetsAt: window.reset_at ? window.reset_at * 1000 : null }
  : null);

export function providerLimitsCodex(usage: ProviderTypes.ProviderCodexUsage): ProviderTypes.ProviderLimitsReading {
  const windows = ([['5h', usage.rate_limit.primary_window], ['week', usage.rate_limit.secondary_window]] as const)
    .flatMap(([label, window]) => {
      const reading = providerLimitsCodexReading(window);

      return reading ? [{ label, ...reading }] : [];
    });

  const models = usage.additional_rate_limits.flatMap((entry) => {
    const name = entry.limit_name.replace(/^GPT-[\d.]+-Codex-/, '') || 'Model';

    return ([['session', entry.rate_limit?.primary_window ?? null], ['weekly', entry.rate_limit?.secondary_window ?? null]] as const)
      .flatMap(([period, window]) => {
        const reading = providerLimitsCodexReading(window);

        return reading ? [{ name, period, ...reading }] : [];
      });
  });

  return {
    windows,
    models,
    plan: usage.plan_type ? providerLimitsTitle(usage.plan_type) : null,
    resets: usage.rate_limit_reset_credits?.available_count ?? null,
  };
}

export function providerLimitsEmpty(providerId: string, name: string, credential: ContractsTypes.ProviderAuthType): ContractsTypes.ProviderLimits {
  return { providerId, name, windows: [], models: [], email: null, plan: null, resets: null, credential, spend: null, balance: null };
}
