import { closeSync, mkdirSync, openSync } from 'node:fs';
import { dirname } from 'node:path';
import { BOT_POWERSHELL_ARGS, BOT_POWERSHELL_PRELUDE } from '../bot/bot.constants';
import { BACKGROUND_STOP_GRACE_MS, BACKGROUND_TAIL_BYTES, BACKGROUND_TAIL_LINES } from './background.constants';
import type * as BackgroundTypes from '../../types/background.types';

const backgroundRunning = new Map<string, { pid: number; end: (status: BackgroundTypes.BackgroundStatus) => void }>();

process.once('exit', () => {
  for (const { pid } of backgroundRunning.values()) {
    if (process.platform === 'win32') {
      Bun.spawnSync([
        'taskkill',
        '/T',
        '/F',
        '/PID',
        String(pid),
      ], { windowsHide: true });
    } else {
      backgroundKillTree(pid, 'SIGKILL');
    }
  }
});

function backgroundShell(command: string): string[] {
  if (process.platform !== 'win32') {
    return ['/bin/bash', '-c', command];
  }

  return [
    Bun.which('pwsh') ? 'pwsh' : 'powershell',
    ...BOT_POWERSHELL_ARGS,
    `${BOT_POWERSHELL_PRELUDE}\n${command}`,
  ];
}

function backgroundKillTree(pid: number, signal: NodeJS.Signals): boolean {
  if (process.platform === 'win32') {
    Bun.spawn([
      'taskkill',
      '/T',
      '/F',
      '/PID',
      String(pid),
    ], {
      stdout: 'ignore',
      stderr: 'ignore',
      windowsHide: true,
    });

    return true;
  }

  try {
    return process.kill(-pid, signal);
  } catch {
    return false;
  }
}

export function backgroundRunningIds(prefix: string): Set<string> {
  return new Set([...backgroundRunning.keys()].flatMap((key) => (key.startsWith(`${prefix}/`) ? [key.slice(prefix.length + 1)] : [])));
}

export function backgroundStop(key: string): boolean {
  const running = backgroundRunning.get(key);

  running?.end('stopped');

  return running !== undefined;
}

export function backgroundStart(key: string, { command, cwd, env, log, ms, onEnd }: BackgroundTypes.BackgroundStart): void {
  mkdirSync(dirname(log), { recursive: true });

  const out = openSync(log, 'a');

  const child = Bun.spawn(backgroundShell(command), {
    cwd,
    env: { ...process.env, ...env },
    stdin: 'ignore',
    stdout: out,
    stderr: out,
    detached: process.platform !== 'win32',
    windowsHide: true,
  });

  closeSync(out);

  let ending: BackgroundTypes.BackgroundStatus | null = null;

  const backgroundEnding = (status: BackgroundTypes.BackgroundStatus) => {
    if (ending) {
      return;
    }

    ending = status;
    backgroundKillTree(child.pid, 'SIGTERM');
    setTimeout(() => backgroundKillTree(child.pid, 'SIGKILL'), BACKGROUND_STOP_GRACE_MS).unref();
  };

  const timer = setTimeout(() => backgroundEnding('timeout'), ms);

  backgroundRunning.set(key, { pid: child.pid, end: backgroundEnding });

  void child.exited.then((code) => {
    clearTimeout(timer);
    backgroundRunning.delete(key);

    onEnd(ending ?? (code === 0 ? 'done' : 'failed'), ending ? null : code);
  });
}

export async function backgroundTail(log: string): Promise<string> {
  const file = Bun.file(log);
  const text = await file.slice(Math.max(0, file.size - BACKGROUND_TAIL_BYTES)).text().catch(() => '');

  return text.split(/\r?\n/u).slice(-BACKGROUND_TAIL_LINES).join('\n').trim();
}

export function backgroundShort(command: string): string {
  const line = command.replace(/\s+/gu, ' ').trim();

  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
}
