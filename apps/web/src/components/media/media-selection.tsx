import { MediaThumb } from './media-thumb';
import styles from './media.module.css';
import { mediaSections, mediaSize, mediaWhen, mediaWho } from './media.utils';
import type { MediaFile } from '@miolo/contracts';

interface MediaSelectionProps {
  instanceId: string;
  source: 'all' | MediaFile['by'];
  visible: MediaFile[];
  selected: MediaFile[];
  summaryId: string | null;
  onSource: (source: 'all' | MediaFile['by']) => void;
  onSelect: (ids: string[]) => void;
  onOpen: (id: string) => void;
  onDelete: () => void;
}

export function MediaSelection({ instanceId, source, visible, selected, summaryId, onSource, onSelect, onOpen, onDelete }: MediaSelectionProps) {
  const selectedIds = selected.map(({ id }) => id);
  const allSelected = visible.length > 0 && selected.length === visible.length;

  return (
    <nav aria-label="Files" className={styles.list}>
      <div className={styles.selection}>
        <select
          aria-label="Filter by source"
          className={styles.button}
          value={source}
          onChange={({ currentTarget: { value } }) => onSource(value === 'bot' || value === 'owner' ? value : 'all')}
        >
          <option value="all">All files</option>
          <option value="bot">Agent files</option>
          <option value="owner">My uploads</option>
        </select>
        <div className={styles.selectionSummary}>
          <button
            className={styles.button}
            disabled={visible.length === 0}
            type="button"
            onClick={() => onSelect(allSelected ? [] : visible.map(({ id }) => id))}
          >{allSelected ? 'Clear selection' : 'Select all'}</button>
          <span aria-live="polite" className={styles.who}>{`${selected.length} selected`}</span>
        </div>
        <button
          className={styles.button}
          data-variant="destructive"
          disabled={selected.length === 0}
          type="button"
          onClick={onDelete}
        >{`Delete ${selected.length} selected`}</button>
      </div>
      {mediaSections(visible).map((section) => (
        <section key={section.title}>
          <h3 className={styles.section}>{section.title}</h3>
          {section.files.map((item) => (
            <div className={styles.selectable} key={item.id}>
              <input
                aria-label={`Select ${item.name}`}
                checked={selectedIds.includes(item.id)}
                type="checkbox"
                onChange={({ currentTarget: { checked } }) => {
                  onSelect(checked ? [...selectedIds, item.id] : selectedIds.filter((id) => id !== item.id));
                }}
              />
              <button
                aria-current={item.id === summaryId}
                className={styles.row}
                type="button"
                onClick={() => onOpen(item.id)}
              >
                <MediaThumb file={item} instanceId={instanceId} />
                <span className={styles.rowText}>
                  <span className={styles.name}>{item.name}</span>
                  <span className={styles.who}>{`${mediaWho(item)} · ${mediaWhen(item.at)} · ${mediaSize(item.size)}`}</span>
                </span>
              </button>
            </div>
          ))}
        </section>
      ))}
    </nav>
  );
}
