import { systemNotices } from '@miolo/contracts';
import { mediaSize } from '../../components/media/media.utils';
import { noticeMuted } from '../../types/notice.types';
import { rpc } from '../rpc/rpc.client';
import type { NoticeOpen } from '../../types/notice.types';
import type { BotSummary, SystemNotices } from '@miolo/contracts';

const NOTICE_MUTED_KEY = 'miolo.bot.muted';

const NOTICE_STATE = { prefs: systemNotices.parse({}), busySince: new Map<string, number>(), heavy: new Set<string>() };

function noticeMutedRead() {
  try {
    return noticeMuted.parse(JSON.parse(localStorage.getItem(NOTICE_MUTED_KEY) ?? '{}'));
  } catch {
    return {};
  }
}

export function noticeIsMuted(key: string): boolean {
  const muted = noticeMutedRead();

  if (!Object.hasOwn(muted, key)) {
    return false;
  }

  const until = muted[key] ?? null;

  return until === null || until > Date.now();
}

export function noticeMute(key: string, forMs: number | null | 'off') {
  const muted = new Map(Object.entries(noticeMutedRead()));

  if (forMs === 'off') {
    muted.delete(key);
  } else {
    muted.set(key, forMs === null ? null : Date.now() + forMs);
  }

  localStorage.setItem(NOTICE_MUTED_KEY, JSON.stringify(Object.fromEntries(muted)));
}

export function noticePrefsSet(prefs: SystemNotices) {
  NOTICE_STATE.prefs = prefs;
}

function noticeSend(title: string, body: string, isSilent: boolean, open?: NoticeOpen) {
  window.__electrobunSendToHost?.({ notice: { title, body, silent: isSilent, open } });

  if (!isSilent && document.hasFocus()) {
    noticeChime();
  }
}

function noticeChime() {
  const audio = new AudioContext();
  const gain = audio.createGain();

  gain.connect(audio.destination);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.18, audio.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.6);

  [880, 1320].forEach((frequency, index) => {
    const tone = audio.createOscillator();

    tone.type = 'sine';
    tone.frequency.value = frequency;
    tone.connect(gain);
    tone.start(audio.currentTime + index * 0.12);
    tone.stop(audio.currentTime + 0.6);
  });

  setTimeout(() => void audio.close(), 800);
}

export function noticeTest() {
  noticeSend('Miolo', 'This is how a bot tells you it needs you.', !NOTICE_STATE.prefs.sound);
}

export function noticeBots(asking: Set<string>, space: { id: string; label: string }, bots: BotSummary[]) {
  const { prefs, busySince } = NOTICE_STATE;

  bots.forEach((bot) => {
    const key = `${space.id}/${bot.id}`;
    const isNew = bot.asking && !asking.has(key);
    const isQuiet = !prefs.on || (document.hasFocus() && !bot.alwaysNotify) || noticeIsMuted(key);

    if (bot.asking) {
      asking.add(key);
    } else {
      asking.delete(key);
    }

    if (isNew && prefs.questions && !isQuiet) {
      noticeSend(`${bot.name} needs you`, `Waiting for your answer in ${space.label}.`, !prefs.sound, { instanceId: space.id, botId: bot.id });
    }

    noticeHeavy(key, space, bot, isQuiet);

    const took = noticeFinished(busySince, key, bot.busy);

    if (took === null) {
      return;
    }

    const seconds = Math.round(took / 1000);

    if (!bot.asking && prefs.finished && !isQuiet) {
      noticeSend(`${bot.name} is done`, `Finished after ${seconds} s in ${space.label}.`, !prefs.sound, { instanceId: space.id, botId: bot.id });
    }
  });
}

function noticeHeavy(key: string, space: { id: string; label: string }, bot: BotSummary, isQuiet: boolean) {
  const told = `${key}:${bot.heavyDrafts}`;

  if (bot.heavyDrafts === null || isQuiet || NOTICE_STATE.heavy.has(told)) {
    return;
  }

  NOTICE_STATE.heavy.add(told);
  noticeSend(`${bot.name} keeps ${mediaSize(bot.heavyDrafts)} of drafts`, `Clean them in its settings, under Files, or on the space's settings in ${space.label}.`, true, { instanceId: space.id, botId: bot.id });
  void rpc.bots.draftsSeen({ instanceId: space.id, botId: bot.id }).catch(() => undefined);
}

export function noticeFinished(busySince: Map<string, number>, key: string, isBusy: boolean): number | null {
  const started = busySince.get(key);

  if (isBusy) {
    if (started === undefined) {
      busySince.set(key, Date.now());
    }

    return null;
  }

  if (started === undefined) {
    return null;
  }

  busySince.delete(key);

  return Date.now() - started;
}

export function noticeWorkflow(name: string, text: string) {
  if (NOTICE_STATE.prefs.on && NOTICE_STATE.prefs.finished) {
    noticeSend(`${name} finished`, text.slice(0, 280), !NOTICE_STATE.prefs.sound);
  }
}
