import { Tooltip } from '@miolo/ui';
import { Info } from 'lucide-react';
import styles from './panel-drafts-clean.module.css';

export function PanelDraftsInfo() {
  return (
    <Tooltip content="Attempts and downloads. Results stay.">
      <span className={styles.info}>
        <Info
          aria-label="What drafts are"
          size={12}
        />
      </span>
    </Tooltip>
  );
}
