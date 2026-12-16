import { z } from 'zod';

export const phoneDevice = z.object({
  deviceId: z.string(),
  name: z.string(),
  pairedAt: z.number(),
  lastSeenAt: z.number(),
  pushEnabled: z.boolean(),
});

export const phoneStatus = z.object({
  tailscale: z.enum(['missing', 'stopped', 'signed-out', 'ready']),
  isOn: z.boolean(),
  address: z.string().nullable(),
  problem: z.string().nullable(),
  problemLink: z.string().nullable(),
  devices: z.array(phoneDevice),
});

export const phoneOnInput = z.object({ isOn: z.boolean() });

export const phonePair = z.object({
  url: z.string(),
  svg: z.string(),
  expiresAt: z.number(),
});

export const phoneDeviceTarget = z.object({ deviceId: z.string().min(1) });

export const phonePushSubscription = z.object({
  endpoint: z.url({ protocol: /^https$/u }),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export const phonePushInput = z.object({ subscription: phonePushSubscription.nullable() });

export const phonePushState = z.object({
  publicKey: z.string(),
  isOn: z.boolean(),
  muted: z.array(z.string()),
});

export const phonePushTestResult = z.enum(['accepted', 'not-enabled', 'rate-limited', 'failed']);

export type PhonePushTestResult = z.infer<typeof phonePushTestResult>;

export const phonePushMute = z.object({ bot: z.string().min(1).max(300), isMuted: z.boolean() });

export type PhoneDevice = z.infer<typeof phoneDevice>;
export type PhoneStatus = z.infer<typeof phoneStatus>;
export type PhoneOnInput = z.infer<typeof phoneOnInput>;
export type PhonePair = z.infer<typeof phonePair>;
export type PhoneDeviceTarget = z.infer<typeof phoneDeviceTarget>;
export type PhonePushSubscription = z.infer<typeof phonePushSubscription>;
export type PhonePushInput = z.infer<typeof phonePushInput>;
export type PhonePushState = z.infer<typeof phonePushState>;
export type PhonePushMute = z.infer<typeof phonePushMute>;
