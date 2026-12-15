export const PHONE_FILE = 'phone.json';

export const PHONE_DEVICE_COOKIE = 'miolo-device';

export const PHONE_DEVICE_DAYS = 400;

export const PHONE_PAIR_MS = 5 * 60 * 1000;

export const PHONE_SEEN_MS = 60 * 60 * 1000;

export const PHONE_PORTS = [443, 8443] as const;

export const PHONE_RUN_MS = 15_000;

export const PHONE_PAIR_PATH = '/pair';

export const PHONE_LINK = /https:\/\/login\.tailscale\.com\/\S+(?=\s)/u;

export const PHONE_CLI_ENV = 'TAILSCALE_BE_CLI';

export const PHONE_PUSH_SUBJECT = 'mailto:push@miolo.invalid';

export const PHONE_PUSH_TTL_S = 6 * 60 * 60;

export const PHONE_TEST_COOLDOWN_MS = 15_000;

export const PHONE_TEST_TIMEOUT_MS = 10_000;

export const PHONE_TEST_TTL_S = 60;
