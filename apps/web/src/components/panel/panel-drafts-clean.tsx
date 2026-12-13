import { Popover, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { mediaSize } from '../media/media.utils';
import rows from './panel-bot-page.module.css';
import styles from './panel-drafts-clean.module.css';
import { PANEL_DRAFTS_TEMP, PANEL_DRAFTS_TEMP_LABEL } from './panel.constants';
import type * as ContractsTypes from '@miolo/contracts';

interface PanelDraftsCleanProps {
  target: ContractsTypes.BotTarget;
  botName: string;
  size: number;
  onCleaned: (freed: number) => void;
}

export function PanelDraftsClean({ target, botName, size, onCleaned }: PanelDraftsCleanProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [largest, setLargest] = useState<ContractsTypes.BotDrafts['largest'] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const open = (next: boolean) => {
    setIsOpen(next);
    setFailure(null);

    if (next) {
      void rpc.bots.drafts(target).then(({ largest: found }) => setLargest(found), () => setLargest([]));
    }
  };

  const clean = async () => {
    setIsWorking(true);
    setFailure(null);

    try {
      const { freed } = await rpc.bots.draftsClean(target);

      setIsOpen(false);
      onCleaned(freed);
    } catch {
      setFailure(`Wait until ${botName} finishes, then try again.`);
    }

    setIsWorking(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={open}>
      <PopoverTrigger
        className={rows.small}
        disabled={size === 0}
        type="button"
        onClick={(event) => event.stopPropagation()}
      >Clean…</PopoverTrigger>
      <PopoverContent
        align="end"
        className={styles.ask}
        side="bottom"
      >
        <strong className={styles.title}>Delete {botName}'s drafts? {mediaSize(size)}</strong>
        <span className={styles.list}>
          {(largest ?? []).map(({ name, size: part }) => (
            <span className={styles.item} key={name}>
              <span>{name === PANEL_DRAFTS_TEMP ? PANEL_DRAFTS_TEMP_LABEL : name}</span>
              <span>{mediaSize(part)}</span>
            </span>
          ))}
        </span>
        <span className={styles.keep}>{failure ?? 'Attempts, downloads and temporary files go. Its results, chats and memory stay.'}</span>
        <span className={styles.buttons}>
          <button
            className={rows.small}
            type="button"
            onClick={() => open(false)}
          >Cancel</button>
          <button
            className={`${rows.small} ${rows.danger}`}
            disabled={isWorking}
            type="button"
            onClick={() => void clean()}
          >Delete drafts</button>
        </span>
      </PopoverContent>
    </Popover>
  );
}
