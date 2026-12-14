import { dockChange } from '../types/dock.types';
import { noteQuickChange } from '../types/note.types';
import { systemBotInstructions, systemBotInstructionsInput, systemBrowserHomeInput, systemChangeResult, systemFreed, systemInfo, systemNotices, systemOpenFileInput, systemOpenInput, systemStartInput, systemStorage, systemStorageInput } from '../types/system.types';
import { ocAuth, ocFind, ocWrite } from './rpc.bases';

export const systemContract = {
  openUrl: ocWrite.input(systemOpenInput).output(systemChangeResult),
  openFile: ocWrite.input(systemOpenFileInput).output(systemChangeResult),
  info: ocAuth.output(systemInfo),
  ping: ocAuth.output(systemChangeResult),
  openFolder: ocAuth.output(systemChangeResult),
  startAtLogin: ocWrite.input(systemStartInput).output(systemChangeResult),
  browserHome: ocWrite.input(systemBrowserHomeInput).output(systemChangeResult),
  botInstructions: {
    get: ocAuth.output(systemBotInstructions),
    set: ocWrite.input(systemBotInstructionsInput).output(systemChangeResult),
  },
  customModules: ocWrite.input(systemStartInput).output(systemChangeResult),
  notices: ocWrite.input(systemNotices).output(systemChangeResult),
  dock: ocWrite.input(dockChange).output(systemChangeResult),
  quickNote: ocWrite.input(noteQuickChange).output(systemChangeResult),
  storage: ocFind.input(systemStorageInput).output(systemStorage),
  cacheClear: ocWrite.output(systemFreed),
};
