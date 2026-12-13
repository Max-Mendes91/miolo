import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { botDraftsWarned } from '../../types/bot.types';
import { backgroundRunningIds } from '../background/background.utils';
import { botToolBusy, botToolKey } from './bot-tool.utils';
import { BOT_CACHE_VARS, BOT_DRAFTS_SHOWN, BOT_DRAFTS_TMP, BOT_DRAFTS_WARNED_FILE, BOT_FOLDERS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';

async function botDraftsSize(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);

  if (!info?.isDirectory()) {
    return info?.size ?? 0;
  }

  const names = await readdir(path).catch(() => []);
  const sizes = await Promise.all(names.map(async (name) => botDraftsSize(join(path, name))));

  return sizes.reduce((total, size) => total + size, 0);
}

async function botDraftsNewest(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);

  if (!info?.isDirectory()) {
    return info?.mtimeMs ?? 0;
  }

  const names = await readdir(path).catch(() => []);
  const times = await Promise.all(names.map(async (name) => botDraftsNewest(join(path, name))));

  return Math.max(info.mtimeMs, ...times);
}

function botDraftsDir(botDir: string): string {
  return join(botDir, BOT_FOLDERS.drafts);
}

export function botDraftsEnv(botDir: string, cacheDir: string) {
  const tmp = join(botDraftsDir(botDir), BOT_DRAFTS_TMP);
  const caches = Object.entries(BOT_CACHE_VARS).map(([name, folder]) => [name, join(cacheDir, folder)]);

  return { TMPDIR: tmp, TEMP: tmp, TMP: tmp, ...Object.fromEntries(caches) };
}

export async function botDraftsPrepare(botDir: string): Promise<void> {
  await Promise.all([
    mkdir(join(botDraftsDir(botDir), BOT_DRAFTS_TMP), { recursive: true, mode: 0o700 }),
    mkdir(join(botDir, BOT_FOLDERS.results), { recursive: true, mode: 0o700 }),
  ]);
}

export async function botDraftsLargest(botDir: string): Promise<{ name: string; size: number }[]> {
  const dir = botDraftsDir(botDir);
  const names = await readdir(dir).catch(() => []);
  const found = await Promise.all(names.map(async (name) => ({ name, size: await botDraftsSize(join(dir, name)) })));

  return found.filter(({ size }) => size > 0).sort((left, right) => right.size - left.size).slice(0, BOT_DRAFTS_SHOWN);
}

export async function botDraftsMeasure(botDir: string): Promise<number> {
  return botDraftsSize(botDraftsDir(botDir));
}

export async function botDraftsClean(botDir: string, before: number | null): Promise<number> {
  const dir = botDraftsDir(botDir);
  const names = await readdir(dir).catch(() => []);

  const freed = await Promise.all(names.map(async (name) => {
    const path = join(dir, name);

    if (before !== null && await botDraftsNewest(path) >= before) {
      return 0;
    }

    const size = await botDraftsSize(path);

    await rm(path, { recursive: true, force: true }).catch(() => undefined);

    return size - await botDraftsSize(path);
  }));

  await botDraftsPrepare(botDir);

  return freed.reduce((total, size) => total + size, 0);
}

export async function botDraftsWarnedRead(botDir: string): Promise<number> {
  const found = await readFile(join(botDir, BOT_DRAFTS_WARNED_FILE), 'utf8')
    .then((text) => botDraftsWarned.safeParse(JSON.parse(text)))
    .catch(() => null);

  return found?.success ? found.data.bytes : 0;
}

export async function botDraftsWarnedWrite(botDir: string, bytes: number): Promise<void> {
  await writeFile(join(botDir, BOT_DRAFTS_WARNED_FILE), JSON.stringify({ bytes }));
}

export function botDraftsWorking(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): boolean {
  return botToolBusy(deps.busy, params) || backgroundRunningIds(botToolKey(params)).size > 0;
}
