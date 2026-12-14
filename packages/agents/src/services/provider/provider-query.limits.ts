import { Errors } from '@miolo/errors';
import { providerBalanceSources, providerClaudeProfile, providerClaudeUsage, providerCodexToken, providerCodexUsage } from '../../types/provider.types';
import { providerLimitsClaude, providerLimitsClaudeProfile, providerLimitsCodex, providerLimitsEmpty } from './provider-limits.utils';
import { PROVIDER_LIMITS, PROVIDER_LIMITS_BACKOFF_MAX_MS, PROVIDER_LIMITS_EVERY_MS, PROVIDER_LIMITS_IDS, PROVIDER_LIMITS_PROFILE_URL, PROVIDER_LIMITS_TIMEOUT_MS, PROVIDER_NAMES, PROVIDER_OAUTH_MOVED } from './provider.constants';
import { providerCredentialType } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function providerQueryLimits(deps: ProviderTypes.ProviderServiceDeps): Promise<ContractsTypes.ProviderLimits[]> {
  const { runtime } = deps.models;

  const providerLimitsRead = async (providerId: keyof typeof PROVIDER_LIMITS): Promise<ContractsTypes.ProviderLimits | null> => {
    const token = (await runtime.getAuth(providerId))?.auth.apiKey;

    if (!token) {
      return null;
    }

    const claims = providerId === 'openai-codex' ? providerCodexToken.safeParse(token.split('.')[1] ?? '') : null;
    const headers = new Headers({ authorization: `Bearer ${token}` });

    if (providerId === 'anthropic') {
      headers.set('anthropic-beta', 'oauth-2025-04-20');
    }

    if (claims?.success) {
      headers.set('chatgpt-account-id', claims.data['https://api.openai.com/auth'].chatgpt_account_id);
    }

    const response = await fetch(PROVIDER_LIMITS[providerId].url, { headers, signal: AbortSignal.timeout(PROVIDER_LIMITS_TIMEOUT_MS) });

    if (!response.ok) {
      throw new Errors.INTERNAL_ERROR({ internal: `${PROVIDER_LIMITS[providerId].name} usage answered ${response.status}` });
    }

    const body = await response.json();

    if (providerId === 'anthropic') {
      const usage = providerClaudeUsage.safeParse(body);
      const reading = usage.success ? providerLimitsClaude(usage.data) : null;

      const profile = await fetch(PROVIDER_LIMITS_PROFILE_URL, { headers, signal: AbortSignal.timeout(PROVIDER_LIMITS_TIMEOUT_MS) })
        .then(async (answer) => {
          const parsed = answer.ok ? providerClaudeProfile.safeParse(await answer.json()) : null;

          return parsed?.success ? providerLimitsClaudeProfile(parsed.data) : null;
        }, () => null);

      return reading && reading.windows.length > 0
        ? { ...providerLimitsEmpty(providerId, PROVIDER_LIMITS[providerId].name, 'oauth'), ...reading, email: profile?.email ?? null, plan: profile?.plan ?? null }
        : null;
    }

    const usage = providerCodexUsage.safeParse(body);
    const reading = usage.success ? providerLimitsCodex(usage.data) : null;

    return reading && reading.windows.length > 0
      ? { ...providerLimitsEmpty(providerId, PROVIDER_LIMITS[providerId].name, 'oauth'), ...reading, email: claims?.success ? claims.data['https://api.openai.com/profile'].email : null }
      : null;
  };

  const providerLimitsFresh = async (providerId: string, read: ProviderTypes.ProviderLimitsReader) => {
    const cached = deps.limits.get(providerId) ?? { value: null, next: 0, wait: PROVIDER_LIMITS_EVERY_MS, reading: null };

    if (cached.reading) {
      await cached.reading;

      return;
    }

    if (Date.now() < cached.next) {
      return;
    }

    const reading = read().then(
      (value) => deps.limits.set(providerId, {
        value,
        next: Date.now() + PROVIDER_LIMITS_EVERY_MS,
        wait: PROVIDER_LIMITS_EVERY_MS,
        reading: null,
      }),
      () => deps.limits.set(providerId, {
        value: cached.value,
        next: Date.now() + cached.wait,
        wait: Math.min(cached.wait * 2, PROVIDER_LIMITS_BACKOFF_MAX_MS),
        reading: null,
      }),
    ).then(() => undefined);

    deps.limits.set(providerId, { ...cached, reading });
    await reading;
  };

  const connected = runtime.getProviders().flatMap((provider) => {
    const isOAuth = runtime.isUsingOAuth(provider.id);
    const isConnected = runtime.getProviderAuthStatus(provider.id).configured && !(isOAuth && PROVIDER_OAUTH_MOVED.has(provider.id));
    const plan = isOAuth ? PROVIDER_LIMITS_IDS.find((providerId) => providerId === provider.id) : undefined;

    return isConnected ? [{ provider, isOAuth, plan }] : [];
  });

  const providerBalanceRead = async (providerId: string, source: ProviderTypes.ProviderBalanceSource): Promise<ContractsTypes.ProviderLimits> => {
    const token = (await runtime.getAuth(providerId))?.auth.apiKey;

    if (!token) {
      throw new Errors.INTERNAL_ERROR({ internal: `${providerId} has no key to read its balance` });
    }

    const response = await fetch(source.url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(PROVIDER_LIMITS_TIMEOUT_MS) });

    if (!response.ok) {
      throw new Errors.INTERNAL_ERROR({ internal: `${providerId} balance answered ${response.status}` });
    }

    return { ...providerLimitsEmpty(providerId, providerId, 'api_key'), balance: source.schema.parse(await response.json()) };
  };

  await Promise.all(connected.flatMap(({ provider, isOAuth, plan }) => {
    if (plan) {
      return [providerLimitsFresh(plan, async () => providerLimitsRead(plan))];
    }

    const source = isOAuth ? undefined : providerBalanceSources.get(provider.id);

    return source ? [providerLimitsFresh(provider.id, async () => providerBalanceRead(provider.id, source))] : [];
  }));

  return connected.map(({ provider, isOAuth, plan }) => {
    if (plan) {
      return deps.limits.get(plan)?.value ?? providerLimitsEmpty(plan, PROVIDER_LIMITS[plan].name, 'oauth');
    }

    return {
      ...providerLimitsEmpty(provider.id, PROVIDER_NAMES.get(provider.id) ?? provider.name, providerCredentialType(isOAuth)),
      spend: { cost: 0, tokens: 0, calls: 0, priced: 0 },
      balance: isOAuth ? null : deps.limits.get(provider.id)?.value?.balance ?? null,
    };
  });
}
