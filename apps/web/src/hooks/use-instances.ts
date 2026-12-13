import { useEffect, useRef, useState } from 'react';
import { bubbleBots } from '../services/bubble/bubble.utils';
import { noticeBots, noticePrefsSet } from '../services/notice/notice.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { InstanceSummary } from '@miolo/contracts';

const INSTANCES_RETRY_MS = 1500;

export function useInstances({ isQuiet = false }: { isQuiet?: boolean } = {}) {
  const [instances, setInstances] = useState<InstanceSummary[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const knownIds = useRef(new Set<string>());
  const labels = useRef(new Map<string, string>());
  const asking = useRef(new Set<string>());

  const reload = async () => {
    const listed = await rpc.instances.list();

    knownIds.current = new Set(listed.map((instance) => instance.id));
    setInstances(listed);
  };

  useEffect(() => {
    const watching = new AbortController();

    const instancesList = async () => {
      const listed = await rpc.instances.list();

      knownIds.current = new Set(listed.map((instance) => instance.id));
      labels.current = new Map(listed.map((instance) => [instance.id, instance.label]));
      asking.current = new Set(listed.flatMap((instance) => instance.bots.filter((bot) => bot.asking).map((bot) => `${instance.id}/${bot.id}`)));
      setInstances(listed);
      setFailure(null);

      if (isQuiet) {
        return;
      }

      void rpc.system.info().then((info) => {
        noticePrefsSet(info.notices);
        listed.forEach((instance) => noticeBots(asking.current, { id: instance.id, label: instance.label }, instance.bots));
      }, () => undefined);
    };

    const instancesWatch = async (): Promise<void> => {
      await instancesList();

      for await (const frame of await rpc.cards.watch(undefined, { signal: watching.signal })) {
        if (knownIds.current.has(frame.instanceId)) {
          if (!isQuiet) {
            noticeBots(asking.current, { id: frame.instanceId, label: labels.current.get(frame.instanceId) ?? '' }, frame.bots);
            bubbleBots(frame.instanceId, frame.bots);
          }

          setInstances((current) => current?.map((instance) => (
            instance.id === frame.instanceId
              ? {
                ...instance,
                label: frame.label ?? instance.label,
                state: frame.state,
                bots: frame.bots,
                refresh: frame.refresh,
                dataAt: frame.dataAt,
                changedAt: frame.changedAt,
              }
              : instance
          )) ?? null);
        } else {
          await instancesList();
        }
      }
    };

    const instancesKeep = async (): Promise<void> => {
      await instancesWatch().catch((error: unknown) => {
        if (!watching.signal.aborted) {
          setFailure(error instanceof Error ? error.message : String(error));
        }
      });

      if (!watching.signal.aborted) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, INSTANCES_RETRY_MS);
        });
        await instancesKeep();
      }
    };

    void instancesKeep();

    return () => watching.abort();
  }, [isQuiet]);

  return { instances, failure, reload };
}
