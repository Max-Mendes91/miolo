import { BOT_CACHE_FOLDER, botStorageParts } from '@miolo/agents';
import { BOT_NO_SPACE, SYSTEM_WINDOW_FILE, systemWindowFile } from '@miolo/contracts';
import { lstat, readdir, readFile, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { instanceBotDir } from '../instance/instance.utils';
import { SYSTEM_STORAGE_FILES_SHOWN, SYSTEM_STORAGE_MODULE_FOLDERS, SYSTEM_STORAGE_SPACES_FOLDER } from './system.constants';
import type * as SystemTypes from '../../types/system.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function systemStorageSize(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);

  if (!info?.isDirectory()) {
    return info?.isFile() ? info.size : 0;
  }

  const names = await readdir(path).catch(() => []);
  const sizes = await Promise.all(names.map(async (name) => systemStorageSize(join(path, name))));

  return sizes.reduce((total, size) => total + size, 0);
}

async function systemStorageWebData(dataDir: string): Promise<number> {
  const saved = await readFile(join(dataDir, SYSTEM_WINDOW_FILE), 'utf8').then((text) => systemWindowFile.safeParse(JSON.parse(text)), () => null);
  const sizes = await Promise.all((saved?.data?.webData ?? []).map(async (path) => systemStorageSize(path)));

  return sizes.reduce((total, size) => total + size, 0);
}

async function systemStorageFolders(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);

  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function systemStorageSpaces(deps: SystemTypes.SystemServiceDeps): Promise<SystemTypes.SystemStorageSpace[]> {
  const known = deps.storageSpaces();
  const folders = await systemStorageFolders(join(deps.dataDir, SYSTEM_STORAGE_SPACES_FOLDER));
  const others = folders.filter((id) => !known.some((space) => space.instanceId === id));

  return [...known, ...others.map((instanceId) => ({ instanceId, dir: join(deps.dataDir, SYSTEM_STORAGE_SPACES_FOLDER, instanceId), bots: [] }))];
}

async function systemStorageBot(dir: string) {
  const [parts, size] = await Promise.all([
    botStorageParts(dir),
    systemStorageSize(dir),
  ]);

  return {
    chats: parts.chatHistory,
    memory: parts.memory,
    files: parts.attachments + parts.results + parts.drafts + parts.tools + parts.other,
    drafts: parts.drafts,
    size,
  };
}

async function systemStorageSpace(deps: SystemTypes.SystemServiceDeps, space: SystemTypes.SystemStorageSpace) {
  const isLoose = space.instanceId === BOT_NO_SPACE;

  const botIds = await systemStorageFolders(join(space.dir, 'bots'));

  const bots = await Promise.all(botIds.map(async (botId) => {
    const name = space.bots.find((bot) => bot.id === botId)?.name;

    return {
      botId,
      artifacts: name ? deps.storageArtifactsBy(space.instanceId, name) : 0,
      ...await systemStorageBot(instanceBotDir(space.dir, botId)),
    };
  }));

  const [whole, botsFolder, artifacts] = await Promise.all([
    isLoose ? Promise.resolve(0) : systemStorageSize(space.dir),
    systemStorageSize(join(space.dir, 'bots')),
    systemStorageSize(join(space.dir, 'artifacts')),
  ]);

  return { instanceId: space.instanceId, bots, botsFolder, artifacts, own: isLoose ? 0 : whole - botsFolder - artifacts };
}

function systemStorageSum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

async function systemStorageFree(dataDir: string): Promise<number | null> {
  const found = await statfs(dataDir).catch(() => null);

  return found ? found.bavail * found.bsize : null;
}

export async function systemStorageMeasure(deps: SystemTypes.SystemServiceDeps): Promise<ContractsTypes.SystemStorage> {
  const spaces = await Promise.all((await systemStorageSpaces(deps)).map(async (space) => systemStorageSpace(deps, space)));
  const bots = spaces.flatMap((space) => space.bots.map((bot) => ({ instanceId: space.instanceId, ...bot })));
  const modules = await Promise.all(SYSTEM_STORAGE_MODULE_FOLDERS.map(async (name) => systemStorageSize(join(deps.dataDir, name))));

  const [data, browser, free, tools] = await Promise.all([
    systemStorageSize(deps.dataDir),
    systemStorageWebData(deps.dataDir),
    systemStorageFree(deps.dataDir),
    systemStorageSize(join(deps.dataDir, BOT_CACHE_FOLDER)),
  ]);

  const kinds = {
    chats: systemStorageSum(bots.map((bot) => bot.chats)),
    files: systemStorageSum(bots.map((bot) => bot.files)),
    browser,
    spaces: systemStorageSum(spaces.map((space) => space.own)),
    artifacts: systemStorageSum(spaces.map((space) => space.artifacts)),
    modules: systemStorageSum(modules),
    memory: systemStorageSum(bots.map((bot) => bot.memory)),
    tools,
  };

  return {
    measuredAt: Date.now(),
    free,
    total: data + browser,
    kinds: { ...kinds, other: Math.max(0, data + browser - systemStorageSum(Object.values(kinds))) },
    spaces: spaces
      .map((space) => ({
        instanceId: space.instanceId,
        size: space.own + space.botsFolder + space.artifacts,
        bots: space.bots
          .map((bot) => ({ botId: bot.botId, size: bot.size + bot.artifacts, drafts: bot.drafts }))
          .sort((left, right) => right.size - left.size),
      }))
      .sort((left, right) => right.size - left.size),
    files: deps.storageSpaces()
      .flatMap((space) => deps.storageFiles(space.instanceId))
      .sort((left, right) => right.size - left.size)
      .slice(0, SYSTEM_STORAGE_FILES_SHOWN),
  };
}
