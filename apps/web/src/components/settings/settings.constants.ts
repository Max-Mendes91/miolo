import type { BOT_COLORS, SystemStorageKind } from '@miolo/contracts';

export const SETTINGS_STORAGE_KINDS: { kind: SystemStorageKind; label: string; color: (typeof BOT_COLORS)[number] }[] = [
  { kind: 'chats', label: 'Chats', color: 'blue' },
  { kind: 'files', label: 'Files', color: 'orange' },
  { kind: 'browser', label: 'Browser', color: 'violet' },
  { kind: 'spaces', label: 'Spaces', color: 'green' },
  { kind: 'artifacts', label: 'Artifacts', color: 'amber' },
  { kind: 'modules', label: 'Modules', color: 'grey' },
  { kind: 'memory', label: 'Memory', color: 'cream' },
  { kind: 'tools', label: 'Tool downloads', color: 'turquoise' },
  { kind: 'other', label: 'Other', color: 'pink' },
];

export const SETTINGS_STORAGE_SHOWN = 5;

export const SETTINGS_COPY_CHECK_MS = 60 * 1000;

export const SETTINGS_COFFEE_URL = 'https://buymeacoffee.com/migsilva?utm_source=miolo-app';

export const SETTINGS_GITHUB_URL = 'https://github.com/migsilva89/miolo?utm_source=miolo-app';
