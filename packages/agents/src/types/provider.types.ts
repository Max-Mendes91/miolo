import { z } from 'zod';
import type { ModelService } from './model.types';
import type * as ContractsTypes from '@miolo/contracts';

export interface ProviderServiceParams {
  models: ModelService;
  dataDir: string;
  openUrl: (url: string) => void;
}

export interface ProviderPromptWaiter {
  promptId: string;
  resolve: (answer: string) => void;
  reject: (error: Error) => void;
}

export interface ProviderLoginRecord {
  id: string;
  providerId: string;
  authType: ContractsTypes.ProviderAuthType;
  status: ContractsTypes.ProviderSession['status'];
  expiresAt: number;
  abort: AbortController;
  timeout?: ReturnType<typeof setTimeout>;
  prompt?: ContractsTypes.ProviderPrompt;
  events: ContractsTypes.ProviderEvent[];
  pending?: ProviderPromptWaiter;
  done: Promise<void>;
  error?: string;
}

export interface ProviderLimitsCache {
  value: ContractsTypes.ProviderLimits | null;
  next: number;
  wait: number;
  reading: Promise<void> | null;
}

export interface ProviderServiceDeps extends ProviderServiceParams {
  sessions: Map<string, ProviderLoginRecord>;
  limits: Map<string, ProviderLimitsCache>;
}

export interface ProviderSessionParams {
  id: string;
}

export interface ProviderTargetParams {
  providerId: string;
}

export type ProviderSettle = () => void;

export const providerLimitWindow = z.object({ utilization: z.number(), resets_at: z.string().nullable().catch(null) });

export const providerClaudeUsage = z.record(z.string(), z.unknown());

export const providerClaudeProfile = z.object({
  account: z.object({
    email: z.string().nullable().catch(null),
    has_claude_max: z.boolean().catch(false),
    has_claude_pro: z.boolean().catch(false),
  }).catch({
    email: null,
    has_claude_max: false,
    has_claude_pro: false,
  }),
});

const providerCodexWindow = z.object({ used_percent: z.number(), reset_at: z.number().nullable().catch(null) }).nullable().catch(null);

const providerCodexLimit = z.object({ primary_window: providerCodexWindow, secondary_window: providerCodexWindow });

export const providerCodexUsage = z.object({
  rate_limit: providerCodexLimit,
  plan_type: z.string().nullable().catch(null),
  additional_rate_limits: z.array(z.object({ limit_name: z.string().catch(''), rate_limit: providerCodexLimit.nullable().catch(null) })).catch([]),
  rate_limit_reset_credits: z.object({ available_count: z.number() }).nullable().catch(null),
});

const providerBalanceAmount = z.union([z.number(), z.string()]).pipe(z.coerce.number()).nullable().catch(null);

const providerOpenRouterKey = z.object({
  data: z.object({
    limit: providerBalanceAmount,
    limit_remaining: providerBalanceAmount,
    usage: providerBalanceAmount,
    usage_monthly: providerBalanceAmount,
  }),
}).transform(({ data }) => ({
  remaining: data.limit_remaining,
  limit: data.limit,
  used: data.usage,
  usedMonthly: data.usage_monthly,
  currency: 'USD',
}));

const providerDeepSeekBalance = z.object({
  balance_infos: z.array(z.object({ currency: z.string(), total_balance: providerBalanceAmount })).min(1),
}).transform(({ balance_infos: infos }) => {
  const info = infos.find((entry) => entry.currency === 'USD') ?? infos[0];

  return { remaining: info.total_balance, limit: null, used: null, currency: info.currency };
});

const providerMoonshotBalance = z.object({ data: z.object({ available_balance: providerBalanceAmount }) });

const providerMoonshotGlobal = providerMoonshotBalance
  .transform(({ data }) => ({ remaining: data.available_balance, limit: null, used: null, currency: 'USD' }));

const providerMoonshotChina = providerMoonshotBalance
  .transform(({ data }) => ({ remaining: data.available_balance, limit: null, used: null, currency: 'CNY' }));

const providerVercelCredits = z.object({ balance: providerBalanceAmount, total_used: providerBalanceAmount })
  .transform((credits) => ({ remaining: credits.balance, limit: null, used: credits.total_used, currency: 'USD' }));

export const providerBalanceSources = new Map([
  ['openrouter', { url: 'https://openrouter.ai/api/v1/key', schema: providerOpenRouterKey }],
  ['deepseek', { url: 'https://api.deepseek.com/user/balance', schema: providerDeepSeekBalance }],
  ['moonshotai', { url: 'https://api.moonshot.ai/v1/users/me/balance', schema: providerMoonshotGlobal }],
  ['moonshotai-cn', { url: 'https://api.moonshot.cn/v1/users/me/balance', schema: providerMoonshotChina }],
  ['vercel-ai-gateway', { url: 'https://ai-gateway.vercel.sh/v1/credits', schema: providerVercelCredits }],
]);

export type ProviderLimitsReader = () => Promise<ContractsTypes.ProviderLimits | null>;

export type ProviderBalanceSource = typeof providerBalanceSources extends Map<string, infer Source> ? Source : never;

export type ProviderClaudeUsage = z.infer<typeof providerClaudeUsage>;

export type ProviderClaudeProfile = z.infer<typeof providerClaudeProfile>;

export type ProviderCodexUsage = z.infer<typeof providerCodexUsage>;

export type ProviderCodexWindow = z.infer<typeof providerCodexWindow>;

export type ProviderLimitsReading = Pick<ContractsTypes.ProviderLimits, 'windows' | 'models' | 'plan' | 'resets'>;

export const providerCodexToken = z.string().transform((part, context) => {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    context.addIssue({ code: 'custom', message: 'The token has no readable claims' });

    return z.NEVER;
  }
}).pipe(z.object({
  'https://api.openai.com/auth': z.object({ chatgpt_account_id: z.string() }),
  'https://api.openai.com/profile': z.object({ email: z.string().nullable().catch(null) }).catch({ email: null }),
}));
