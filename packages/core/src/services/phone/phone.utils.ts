import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import webpush from 'web-push';
import { phoneFile, phoneServeStatus } from '../../types/phone.types';
import { PHONE_CLI_ENV, PHONE_FILE, PHONE_LINK, PHONE_PUSH_SUBJECT, PHONE_RUN_MS } from './phone.constants';
import type * as PhoneTypes from '../../types/phone.types';
import type { z } from 'zod';

export function phoneCli(): string | null {
  const found = Bun.which('tailscale');

  if (found) {
    return found;
  }

  const installed = process.platform === 'win32'
    ? join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Tailscale', 'tailscale.exe')
    : '/Applications/Tailscale.app/Contents/MacOS/Tailscale';

  return existsSync(installed) ? installed : null;
}

export async function phoneRun(cli: string, args: string[]): Promise<PhoneTypes.PhoneRun> {
  const child = Bun.spawn([cli, ...args], {
    env: { ...process.env, [PHONE_CLI_ENV]: '1' },
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: PHONE_RUN_MS,
    windowsHide: true,
  });

  const texts = { out: '', err: '' };
  const linked = Promise.withResolvers<null>();

  const phoneCollect = async (stream: ReadableStream<Uint8Array>, key: keyof typeof texts) => {
    const decoder = new TextDecoder();

    for await (const chunk of stream) {
      texts[key] += decoder.decode(chunk, { stream: true });

      if (PHONE_LINK.test(texts[key])) {
        child.kill();
        linked.resolve(null);

        return;
      }
    }
  };

  await Promise.race([Promise.all([
    child.exited,
    phoneCollect(child.stdout, 'out'),
    phoneCollect(child.stderr, 'err'),
  ]), linked.promise]);

  const link = PHONE_LINK.exec(`${texts.out}\n${texts.err}`)?.[0] ?? null;
  const isOk = child.exitCode === 0 && !link;

  return { isOk, out: isOk ? texts.out : (texts.err || texts.out).trim(), link };
}

export function phoneParse<Schema extends z.ZodType>(schema: Schema, text: string): z.infer<Schema> | null {
  try {
    const parsed = schema.safeParse(JSON.parse(text));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function phoneRead(dataDir: string): PhoneTypes.PhoneFile | null {
  const path = join(dataDir, PHONE_FILE);

  if (!existsSync(path)) {
    return phoneFile.parse({});
  }

  const parsed = phoneParse(phoneFile, readFileSync(path, 'utf8'));

  if (!parsed) {
    renameSync(path, `${path}.unreadable`);
  }

  return parsed;
}

export function phoneWrite(dataDir: string, file: PhoneTypes.PhoneFile): void {
  const path = join(dataDir, PHONE_FILE);

  writeFileSync(`${path}.tmp`, `${JSON.stringify(file, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

export async function phoneServeOwners(cli: string, ours: string[]): Promise<((port: number) => PhoneTypes.PhoneServeOwner) | null> {
  const run = await phoneRun(cli, ['serve', 'status', '--json']);
  const parsed = run.isOk ? phoneParse(phoneServeStatus, run.out.trim() || '{}') : null;

  if (!parsed) {
    return null;
  }

  const { TCP = {}, Web = {} } = parsed;

  return (port) => {
    const webs = Object.entries(Web).filter(([host]) => host.endsWith(`:${port}`));

    if (!(String(port) in TCP) && webs.length === 0) {
      return 'free';
    }

    const handlers = webs.length === 1 ? Object.entries(webs[0]?.[1].Handlers ?? {}) : [];
    const proxy = handlers.length === 1 && handlers[0]?.[0] === '/' ? handlers[0][1].Proxy : undefined;

    return proxy !== undefined && ours.includes(proxy) ? 'miolo' : 'other';
  };
}

export function phoneHash(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function phoneSecret(): string {
  return randomBytes(32).toString('base64url');
}

export function phoneAddress(dnsName: string, httpsPort: number): string {
  const host = dnsName.replace(/\.$/u, '');

  return httpsPort === 443 ? `https://${host}` : `https://${host}:${httpsPort}`;
}

export function phoneDeviceName(userAgent: string | null): string {
  if (userAgent?.includes('iPhone')) {
    return 'iPhone';
  }

  if (userAgent?.includes('iPad')) {
    return 'iPad';
  }

  return userAgent?.includes('Android') ? 'Android phone' : 'Browser';
}

export async function phonePushDeliver(
  { state }: PhoneTypes.PhoneContext,
  { subscription, payload, ttl, timeout }: PhoneTypes.PhonePushDelivery,
): Promise<'accepted' | 'gone' | 'failed'> {
  const { vapid } = state.file;

  if (!vapid) {
    return 'failed';
  }

  const options: webpush.RequestOptions = {
    TTL: ttl,
    vapidDetails: { subject: PHONE_PUSH_SUBJECT, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
  };

  if (timeout !== undefined) {
    options.timeout = timeout;
  }

  try {
    await webpush.sendNotification(subscription, payload, options);

    return 'accepted';
  } catch (error) {
    const status = error instanceof webpush.WebPushError ? error.statusCode : 0;

    return status === 404 || status === 410 ? 'gone' : 'failed';
  }
}

export function phonePushClearGone({ deps, state }: PhoneTypes.PhoneContext, { devices: gone }: { devices: PhoneTypes.PhoneStoredDevice[] }): void {
  if (gone.length === 0) {
    return;
  }

  const expired = new Map(gone.map((device) => [device.deviceId, device.push]));

  const devices = state.file.devices.map((device) => (
    device.push !== null && expired.get(device.deviceId) === device.push ? { ...device, push: null } : device
  ));

  if (devices.some((device, index) => device !== state.file.devices[index])) {
    state.file = { ...state.file, devices };
    phoneWrite(deps.dataDir, state.file);
  }
}
