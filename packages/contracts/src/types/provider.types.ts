import { z } from 'zod';
import { botModel } from './bot.types';

export const providerAuthType = z.enum(['oauth', 'api_key']);

export const providerModel = z.object({
  provider: z.string(),
  id: z.string(),
  name: z.string(),
  contextWindow: z.number().int().nullable(),
});

export const providerModelList = z.array(providerModel);

export const providerEvent = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('info'),
    message: z.string(),
    links: z.array(z.object({ url: z.string(), label: z.string().optional() })).optional(),
  }),
  z.object({
    type: z.literal('auth_url'),
    url: z.string(),
    instructions: z.string().optional(),
  }),
  z.object({
    type: z.literal('device_code'),
    userCode: z.string(),
    verificationUri: z.string(),
    intervalSeconds: z.number().optional(),
    expiresInSeconds: z.number().optional(),
  }),
  z.object({
    type: z.literal('progress'),
    message: z.string(),
  }),
]);

export const providerPrompt = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('select'),
    message: z.string(),
    options: z.array(z.object({
      id: z.string(),
      label: z.string(),
      description: z.string().optional(),
    })),
  }),
  z.object({
    id: z.string(),
    type: z.enum(['text', 'secret', 'manual_code']),
    message: z.string(),
    placeholder: z.string().optional(),
  }),
]);

export const providerSession = z.object({
  id: z.string(),
  providerId: z.string(),
  authType: providerAuthType,
  status: z.enum(['pending', 'completed', 'failed', 'cancelled']),
  events: z.array(providerEvent),
  prompt: providerPrompt.optional(),
  error: z.string().optional(),
});

export const providerSummary = z.object({
  id: z.string(),
  name: z.string(),
  authTypes: z.array(providerAuthType),
  connected: z.boolean(),
  credentialType: providerAuthType.optional(),
  source: z.string().optional(),
  pictures: z.boolean(),
});

const providerCloseMemory = z.enum(['ask', 'auto', 'off']);

export const providerList = z.object({
  providers: z.array(providerSummary),
  defaultModel: botModel.nullable(),
  backgroundModel: botModel.nullable().default(null),
  closeMemory: providerCloseMemory.default('ask'),
  session: providerSession.nullable(),
});

export const providerLimits = z.object({
  providerId: z.string(),
  name: z.string(),
  windows: z.array(z.object({
    label: z.enum(['5h', 'week']),
    usedPercent: z.number(),
    resetsAt: z.number().nullable(),
  })),
  models: z.array(z.object({
    name: z.string(),
    period: z.enum(['session', 'weekly']),
    usedPercent: z.number(),
    resetsAt: z.number().nullable(),
  })),
  email: z.string().nullable(),
  plan: z.string().nullable(),
  resets: z.number().nullable(),
  credential: providerAuthType,
  spend: z.object({
    cost: z.number(),
    tokens: z.number(),
    calls: z.number().int().nonnegative(),
    priced: z.number().int().nonnegative(),
  }).nullable(),
  balance: z.object({
    remaining: z.number().nullable(),
    limit: z.number().nullable(),
    used: z.number().nullable(),
    usedMonthly: z.number().nullable().optional(),
    currency: z.string(),
  }).nullable(),
});

export const providerLimitList = z.array(providerLimits);

export const providerTarget = z.object({ providerId: z.string() });

export const providerConnectInput = providerTarget.extend({ authType: providerAuthType, isBrowserOnly: z.boolean().optional() });

export const providerSessionTarget = z.object({ id: z.string() });

export const providerAnswerInput = providerSessionTarget.extend({ promptId: z.string(), answer: z.string() });

export const providerDefaultInput = z.object({ model: botModel.nullable() });

export const providerCloseMemoryInput = z.object({ closeMemory: providerCloseMemory });

export const providerChangeResult = z.void();

export const providerPiLogins = z.object({ isAvailable: z.boolean(), isOn: z.boolean() });

export const providerPiLoginsInput = z.object({ isOn: z.boolean() });

export type ProviderAuthType = z.infer<typeof providerAuthType>;

export type ProviderModel = z.infer<typeof providerModel>;

export type ProviderEvent = z.infer<typeof providerEvent>;

export type ProviderPrompt = z.infer<typeof providerPrompt>;

export type ProviderSession = z.infer<typeof providerSession>;

export type ProviderSummary = z.infer<typeof providerSummary>;

export type ProviderList = z.infer<typeof providerList>;

export type ProviderConnectInput = z.infer<typeof providerConnectInput>;

export type ProviderAnswerInput = z.infer<typeof providerAnswerInput>;

export type ProviderDefaultInput = z.infer<typeof providerDefaultInput>;
export type ProviderCloseMemory = z.infer<typeof providerCloseMemory>;
export type ProviderCloseMemoryInput = z.infer<typeof providerCloseMemoryInput>;
export type ProviderPiLogins = z.infer<typeof providerPiLogins>;
export type ProviderPiLoginsInput = z.infer<typeof providerPiLoginsInput>;

export type ProviderLimits = z.infer<typeof providerLimits>;
