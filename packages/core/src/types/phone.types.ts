import { phonePushSubscription } from '@miolo/contracts';
import { z } from 'zod';
import type { PhonePushSubscription } from '@miolo/contracts';

const phoneStoredDevice = z.object({
  deviceId: z.string(),
  name: z.string(),
  keyHash: z.string(),
  pairedAt: z.number(),
  lastSeenAt: z.number(),
  push: phonePushSubscription.nullable().default(null),
  muted: z.array(z.string()).default([]),
});

export const phoneFile = z.object({
  isOn: z.boolean().default(false),
  httpsPort: z.number().int().nullable().default(null),
  proxy: z.string().nullable().default(null),
  devices: z.array(phoneStoredDevice).default([]),
  vapid: z.object({ publicKey: z.string(), privateKey: z.string() }).nullable().default(null),
});

export const phoneTailscaleStatus = z.object({
  BackendState: z.string(),
  Self: z.object({ DNSName: z.string() }).nullish(),
});

export const phoneServeStatus = z.object({
  TCP: z.record(z.string(), z.unknown()).optional(),
  Web: z.record(z.string(), z.object({ Handlers: z.record(z.string(), z.object({ Proxy: z.string().optional() })).optional() })).optional(),
});

export type PhoneFile = z.infer<typeof phoneFile>;

export interface PhoneServiceDeps {
  dataDir: string;
  port: () => number;
  onRemoved: (keyHash: string) => void;
}

export type PhoneServeOwner = 'free' | 'miolo' | 'other';

export interface PhoneState {
  file: PhoneFile;
  isServed: boolean;
  dnsName: string | null;
  problem: string | null;
  problemLink: string | null;
  codes: Map<string, number>;
  pushTestAfter: Map<string, number>;
}

export interface PhoneRun {
  isOk: boolean;
  out: string;
  link: string | null;
}

export interface PhoneContext {
  deps: PhoneServiceDeps;
  state: PhoneState;
}

export interface PhoneRedeem {
  code: string;
  userAgent: string | null;
}

export interface PhoneDeviceKey {
  key: string;
}

export interface PhonePushNotice {
  title: string;
  body: string;
  url: string;
  tag: string;
  bot: string | null;
  faceIndex?: number;
}

export type PhoneStoredDevice = PhoneFile['devices'][number];

export type PhonePushTestTarget =
  | { via: 'phone'; key: string }
  | { via: 'desktop'; deviceId: string };

export interface PhonePushDelivery {
  subscription: PhonePushSubscription;
  payload: string;
  ttl: number;
  timeout?: number;
}
