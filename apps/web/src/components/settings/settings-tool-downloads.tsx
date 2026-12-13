import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import rows from '../panel/panel-bot-page.module.css';
import own from './settings-tool-downloads.module.css';
import { settingsSize } from './settings.utils';

interface SettingsToolDownloadsProps {
  size: number;
  onCleared: () => void;
}

export function SettingsToolDownloads({ size, onCleared }: SettingsToolDownloadsProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [isWorking, setIsWorking] = useState(false);

  const clear = async () => {
    setIsWorking(true);
    await rpc.system.cacheClear().catch(() => undefined);
    setIsWorking(false);
    setIsAsking(false);
    onCleared();
  };

  return (
    <div className={styles.rowItem}>
      <span className={styles.rowText}>
        Tool downloads · {settingsSize(size)}
        <span>{isAsking ? 'Only the download copies go. Bots, the tools they installed and their files stay; a bot downloads again what it needs.' : 'Copies of what bots downloaded to install their tools, kept once for all of them'}</span>
      </span>
      {isAsking ? (
        <span className={own.ask}>
          <button
            className={rows.small}
            type="button"
            onClick={() => setIsAsking(false)}
          >Cancel</button>
          <button
            className={`${rows.small} ${rows.danger}`}
            disabled={isWorking}
            type="button"
            onClick={() => void clear()}
          >Clear</button>
        </span>
      ) : (
        <button
          className={rows.small}
          type="button"
          onClick={() => setIsAsking(true)}
        >Clear…</button>
      )}
    </div>
  );
}
