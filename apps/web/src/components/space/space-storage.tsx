import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { mediaSize } from '../media/media.utils';
import styles from '../panel/panel-bot-page.module.css';
import { PanelDraftsClean } from '../panel/panel-drafts-clean';
import { PanelDraftsInfo } from '../panel/panel-drafts-info';
import type { InstanceSummary, SystemStorage } from '@miolo/contracts';

interface SpaceStorageProps {
  instance: InstanceSummary;
}

export function SpaceStorage({ instance }: SpaceStorageProps) {
  const [space, setSpace] = useState<SystemStorage['spaces'][number] | null>(null);
  const [measuredAt, setMeasuredAt] = useState(0);

  useEffect(() => {
    void rpc.system.storage({ fresh: true }).then(
      (found) => setSpace(found.spaces.find((candidate) => candidate.instanceId === instance.id) ?? null),
      () => setSpace(null),
    );
  }, [instance.id, measuredAt]);

  if (!space) {
    return null;
  }

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{instance.label}</span>
          <span className={styles.rowNote}>The space, its bots and what they made</span>
        </span>
        <span className={styles.side}>{mediaSize(space.size)}</span>
      </div>
      {space.bots.map(({ botId, size, drafts }) => {
        const name = instance.bots.find((bot) => bot.id === botId)?.name ?? botId;

        return (
          <div className={styles.row} key={botId}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>{name}</span>
              <span className={styles.rowNote}>{drafts > 0 ? <>{mediaSize(drafts)} of drafts<PanelDraftsInfo /></> : 'No drafts'}</span>
            </span>
            <span className={styles.side}>{mediaSize(size)}</span>
            {drafts > 0 ? (
              <PanelDraftsClean
                botName={name}
                size={drafts}
                target={{ instanceId: instance.id, botId }}
                onCleaned={() => setMeasuredAt(Date.now())}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
