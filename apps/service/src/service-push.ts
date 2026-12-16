import { BOT_BODIES, BOT_COLORS } from '@miolo/contracts';
import { SERVICE_PUSH_DRAFTS_TAG, SERVICE_PUSH_EVERY_MS, SERVICE_PUSH_JOB_MS } from './service.constants';
import type { ServicePushNotice, ServicePushParams } from './types/service.types';

function servicePushLink(instanceId: string, botId: string | null): string {
  const params = new URLSearchParams({ space: instanceId });

  if (botId) {
    params.set('bot', botId);
  }

  return `/?mobile&${params.toString()}`;
}

function servicePushNotice(title: string, body: string, url: string, tag: string, bot: string | null): ServicePushNotice {
  return {
    title,
    body,
    url,
    tag,
    bot,
  };
}

export function servicePush({ list, send }: ServicePushParams) {
  const seen = { isFirst: true, asking: new Set<string>(), needing: new Set<string>(), heavy: new Set<string>(), busySince: new Map<string, number>() };

  const servicePushRound = () => {
    const now = Date.now();
    const notices: ServicePushNotice[] = [];
    const asking = new Set<string>();
    const needing = new Set<string>();
    const heavy = new Set<string>();

    for (const instance of list()) {
      if (instance.enabled && instance.state.level === 'needs-you') {
        needing.add(instance.id);

        if (!seen.needing.has(instance.id)) {
          notices.push(servicePushNotice(`${instance.label} needs you`, instance.state.reason || 'Open it to see why.', servicePushLink(instance.id, null), `space:${instance.id}`, null));
        }
      }

      for (const bot of instance.bots) {
        const key = `${instance.id}/${bot.id}`;
        const body = BOT_BODIES.indexOf(bot.face.body);
        const color = BOT_COLORS.indexOf(bot.face.color);
        const faceIndex = body < 0 || color < 0 ? undefined : body * BOT_COLORS.length + color;
        const since = seen.busySince.get(key);

        if (bot.on && bot.asking) {
          asking.add(key);

          if (!seen.asking.has(key)) {
            notices.push({ ...servicePushNotice(`${bot.name} asks you`, 'Open the chat to answer.', servicePushLink(instance.id, bot.id), `ask:${key}`, key), faceIndex });
          }
        }

        if (bot.heavyDrafts !== null) {
          const told = `${key}:${bot.heavyDrafts}`;

          heavy.add(told);

          if (!seen.heavy.has(told)) {
            notices.push({ ...servicePushNotice(`${bot.name} keeps ${(bot.heavyDrafts / 1024 ** 3).toFixed(1)} GB of drafts`, 'Clean them on a computer, in its settings under Files.', servicePushLink(instance.id, bot.id), `${SERVICE_PUSH_DRAFTS_TAG}${key}`, key), faceIndex });
          }
        }

        if (bot.busy && since === undefined) {
          seen.busySince.set(key, now);
        }

        if (!bot.busy && since !== undefined) {
          seen.busySince.delete(key);

          if (now - since >= SERVICE_PUSH_JOB_MS && !bot.asking) {
            notices.push({ ...servicePushNotice(`${bot.name} finished`, 'Open the chat to see what it did.', servicePushLink(instance.id, bot.id), `done:${key}`, key), faceIndex });
          }
        }
      }
    }

    seen.asking = asking;
    seen.needing = needing;
    seen.heavy = heavy;

    const isFirst = seen.isFirst;

    seen.isFirst = false;
    notices.filter((notice) => !isFirst || notice.tag.startsWith(SERVICE_PUSH_DRAFTS_TAG)).forEach((notice) => void send(notice));
  };

  setInterval(servicePushRound, SERVICE_PUSH_EVERY_MS);
}
