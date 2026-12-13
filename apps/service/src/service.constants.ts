import { INSTANCE_IMPORT_MAX_BYTES } from '@miolo/contracts';
import { join } from 'node:path';

export const SERVICE_WORKER_FLAG = '--module-worker';

export const SERVICE_BUILT = process.env.MIOLO_SERVICE_BUILT === 'true';

export const SERVICE_ROOT = SERVICE_BUILT ? import.meta.dir : join(import.meta.dir, '..', '..', '..');

export const SERVICE_PACKAGE = SERVICE_BUILT ? join(SERVICE_ROOT, 'package.json') : join(SERVICE_ROOT, 'apps', 'window', 'package.json');

export const SERVICE_MODULES = join(SERVICE_ROOT, 'modules');

export const SERVICE_SOCKET_MAX_BYTES = 64 * 1024 * 1024;

export const SERVICE_REQUEST_MAX_BYTES = INSTANCE_IMPORT_MAX_BYTES + 1024 * 1024;

export const SERVICE_STOP_MS = 10_000;

export const SERVICE_AFTER_PID = 'MIOLO_AFTER_PID';

export const SERVICE_RESTART_MS = 500;

export const SERVICE_AFTER_WAIT_MS = 30_000;

export const SERVICE_AFTER_POLL_MS = 100;

export const SERVICE_VOICE_SECRETS = '_voice';

export const SERVICE_WEB_SEARCH_SECRETS = '_web-search';

export const SERVICE_JUDGE_SECRETS = '_judge';

export const SERVICE_TRASH_SWEEP_MS = 24 * 60 * 60 * 1000;

export const SERVICE_DRAFTS_ROUND_MS = 24 * 60 * 60 * 1000;

export const SERVICE_COPY_TICK_MS = 5 * 60 * 1000;

export const SERVICE_CONNECTOR_IDS = 'connector-ids.json';

export const SERVICE_ACTIVITY_LOG = ['logs', 'activity.jsonl'] as const;

export const SERVICE_ACTIVITY_KEEP = 2000;

export const SERVICE_ACTIVITY_TRIM_BYTES = 600_000;

export const SERVICE_MCP_NAME_FLAG = '--name';

export const SERVICE_MCP_NAME_MAX = 64;

export const SERVICE_MCP_SKIPPED_WORDS = new Set(['mcp', 'client']);

export const SERVICE_MCP_NOT_RUNNING = 'Miolo is not running on this computer. Ask the owner to open Miolo, then try again.';

export const SERVICE_MCP_NOT_FOUND = 'Not found: that bot does not accept outside agents, or the deliveryId expired. Call miolo_bots for the bots you can message.';

export const SERVICE_PUSH_EVERY_MS = 5000;
export const SERVICE_PUSH_DRAFTS_TAG = 'drafts:';

export const SERVICE_PUSH_JOB_MS = 60_000;

export const SERVICE_REVIVE_MS = 10_000;

export const SERVICE_REVIVE_MAX = 3;

export const SERVICE_REVIVE_WINDOW_MS = 30 * 60 * 1000;

export const SERVICE_REVIVE_LOG = ['logs', 'modules.jsonl'] as const;

export const SERVICE_BRAIN_REFRESH_MS = 10_000;

export const SERVICE_WAKE_MS = 30_000;

export const SERVICE_PHONE_FOLLOW_MS = 60_000;
