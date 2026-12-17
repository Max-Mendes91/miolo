import { Dialog, DialogContent } from '@miolo/ui';
import styles from './media.module.css';
import type { MediaFile } from '@miolo/contracts';

interface MediaBulkConfirmProps {
  confirmed: MediaFile[] | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function MediaBulkConfirm({ confirmed, isDeleting, onClose, onConfirm }: MediaBulkConfirmProps) {
  const confirmedCount = confirmed?.length ?? 0;
  const filesLabel = `${confirmedCount} ${confirmedCount === 1 ? 'file' : 'files'}`;

  return (
    <Dialog
      open={confirmed !== null}
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          onClose();
        }
      }}
    >
      <DialogContent
        description="The chat messages stay, but the selected files are permanently removed from this computer."
        title={`Delete ${filesLabel}?`}
      >
        <ul className={styles.confirmFiles}>
          {confirmed?.map(({ id, name }) => <li key={id}>{name}</li>)}
        </ul>
        <div className={styles.confirmActions}>
          <button
            className={styles.button}
            disabled={isDeleting}
            type="button"
            onClick={() => onClose()}
          >Keep files</button>
          <button
            className={styles.button}
            data-variant="destructive"
            disabled={isDeleting}
            type="button"
            onClick={onConfirm}
          >{`Delete ${filesLabel} for good`}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
