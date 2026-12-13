import { BOT_CACHE_FOLDER } from '@miolo/agents';
import { SYSTEM_BROWSER_HOME } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { systemLoginIsOn, systemLoginSet, systemLoginSupported } from './system-login.utils';
import { systemStorageMeasure, systemStorageSize } from './system-storage.utils';
import { SYSTEM_STORAGE_KEPT_MS } from './system.constants';
import { systemOpenPath } from './system.utils';
import type * as SystemTypes from '../../types/system.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeSystemService(deps: SystemTypes.SystemServiceDeps) {
  let measured: ContractsTypes.SystemStorage | null = null;

  return {
    actions: {
      openFolder: () => systemOpenPath(deps.dataDir),
      browserHome: ({ url }: ContractsTypes.SystemBrowserHomeInput) => deps.setBrowserHome(url),
      notices: (notices: ContractsTypes.SystemNotices) => deps.setNotices(notices),
      dock: (change: ContractsTypes.DockChange) => deps.setDock(change),
      quickNote: (change: ContractsTypes.NoteQuickChange) => deps.setQuickNote(change),
      customModules: async ({ on }: ContractsTypes.SystemStartInput) => deps.setCustomModules(on),
      cacheClear: async (): Promise<ContractsTypes.SystemFreed> => {
        const folder = join(deps.dataDir, BOT_CACHE_FOLDER);
        const before = await systemStorageSize(folder);

        await rm(folder, { recursive: true, force: true }).catch(() => undefined);
        measured = null;

        return { freed: before - await systemStorageSize(folder) };
      },
      startAtLogin: async ({ on }: ContractsTypes.SystemStartInput) => {
        if (!await systemLoginSet(deps.dataDir, [process.execPath, deps.entry], on)) {
          throw new Errors.VALIDATION_ERROR({ fields: { on: { message: 'Miolo could not change how it starts on this computer' } } });
        }
      },
    },
    queries: {
      info: async (): Promise<ContractsTypes.SystemInfo> => ({
        dataDir: deps.dataDir,
        version: deps.version,
        modules: deps.modules(),
        startAtLogin: await systemLoginIsOn(deps.dataDir),
        startAtLoginSupported: systemLoginSupported(),
        browserHome: deps.browserHome() ?? SYSTEM_BROWSER_HOME,
        customModules: deps.customModules(),
        notices: deps.notices(),
        dock: deps.dock(),
        quickNote: deps.quickNote(),
      }),
      storage: async ({ fresh = false }: ContractsTypes.SystemStorageInput): Promise<ContractsTypes.SystemStorage> => {
        if (!fresh && measured && Date.now() - measured.measuredAt < SYSTEM_STORAGE_KEPT_MS) {
          return measured;
        }

        measured = await systemStorageMeasure(deps);

        return measured;
      },
    },
  };
}

export type SystemService = ReturnType<typeof makeSystemService>;
