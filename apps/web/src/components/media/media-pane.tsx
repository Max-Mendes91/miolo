import { Tooltip } from '@miolo/ui';
import { Download, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMedia } from '../../hooks/use-media';
import { rpc } from '../../services/rpc/rpc.client';
import { MediaBulkConfirm } from './media-bulk-confirm';
import { MediaSelection } from './media-selection';
import { MediaView } from './media-view';
import styles from './media.module.css';
import { mediaSize, mediaWhen } from './media.utils';
import type { MediaData, MediaFile } from '@miolo/contracts';
import type { ReactNode } from 'react';

interface MediaPaneProps {
  instanceId: string;
  fileId: string | null;
  onFile: (fileId: string) => void;
  onClose?: () => void;
  lead?: ReactNode;
  end?: ReactNode;
}

export function MediaPane({ instanceId, fileId, onFile, onClose, lead = null, end = null }: MediaPaneProps) {
  const { files, refresh } = useMedia(instanceId);
  const [source, setSource] = useState<'all' | MediaFile['by']>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState<MediaFile[] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const visible = files?.filter((file) => source === 'all' || source === file.by) ?? [];
  const selected = visible.filter((file) => selectedIds.includes(file.id));
  const summary = visible.find((file) => file.id === fileId) ?? visible.at(0) ?? null;
  const summaryId = summary?.id ?? null;
  const [shown, setShown] = useState<MediaData | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (summaryId === null) {
      return;
    }

    let alive = true;

    void rpc.media.read({ instanceId, fileId: summaryId }).then((loaded) => {
      if (alive) {
        setShown(loaded);
      }
    }, () => {
      if (alive) {
        setFailure('This file could not be read.');
      }
    });

    return () => {
      alive = false;
    };
  }, [instanceId, summaryId]);

  const remove = async () => {
    if (!summaryId) {
      return;
    }

    setIsRemoving(false);
    await rpc.media.remove({ instanceId, fileId: summaryId }).then(refresh).catch(() => setFailure('The file was not deleted.'));
  };

  const removeSelected = async () => {
    if (!confirmed || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setFailure(null);
    const fileIds = confirmed.map(({ id }) => id);

    try {
      const { failedIds } = await rpc.media.removeMany({ instanceId, fileIds });
      setSelectedIds(failedIds);
      if (failedIds.length > 0) {
        setFailure(failedIds.length === 1 ? '1 file was not deleted.' : `${failedIds.length} files were not deleted.`);
      }
    } catch {
      setFailure('The selected files could not be deleted.');
    } finally {
      refresh();
      setConfirmed(null);
      setIsDeleting(false);
    }
  };

  const save = async () => {
    if (summaryId) {
      await rpc.media.save({ instanceId, fileId: summaryId }).catch(() => setFailure('The file was not saved.'));
    }
  };

  const close = onClose ? (
    <Tooltip content="Close media" side="bottom">
      <button
        aria-label="Close media"
        className={styles.tool}
        type="button"
        onClick={onClose}
      ><X size={15} /></button>
    </Tooltip>
  ) : null;

  if (files === null) {
    return <div className={styles.pane} />;
  }

  if (files.length === 0 && !confirmed) {
    return (
      <div className={styles.pane}>
        {lead || close || end ? <div className={styles.head}>{lead}<span className={styles.grow} />{close}{end}</div> : null}
        {failure ? <p className={styles.failure} role="alert">{failure}</p> : null}
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No files yet</p>
          <p className={styles.muted}>Images, PDFs and other files you send to the bots here, and the ones they send you, show up here.</p>
        </div>
      </div>
    );
  }

  const file = shown?.id === summaryId ? shown : null;
  const sender = summary?.by === 'owner' ? `Sent by you to ${summary.botName}` : `Sent by ${summary?.botName}`;

  return (
    <div className={styles.pane}>
      <div className={styles.split}>
        <MediaSelection
          instanceId={instanceId}
          selected={selected}
          source={source}
          summaryId={summaryId}
          visible={visible}
          onDelete={() => {
            setIsRemoving(false);
            setConfirmed(selected);
          }}
          onOpen={(id) => {
            setIsRemoving(false);
            setFailure(null);
            onFile(id);
          }}
          onSelect={setSelectedIds}
          onSource={(next) => {
            setSource(next);
            setSelectedIds([]);
            setIsRemoving(false);
            setFailure(null);
          }}
        />
        <div className={styles.view}>
          <div className={styles.head}>
            {lead}
            {summary ? (
              <span className={styles.headText}>
                <span className={styles.title}>{summary.name}</span>
                <span className={styles.who}>{`${sender} · ${mediaWhen(summary.at)} · ${mediaSize(summary.size)}`}</span>
              </span>
            ) : <span className={styles.grow} />}
            {summary ? (
              <Tooltip content="Save to Downloads" side="bottom">
                <button
                  aria-label="Save"
                  className={styles.tool}
                  type="button"
                  onClick={() => void save()}
                ><Download size={15} /></button>
              </Tooltip>
            ) : null}
            {summary && isRemoving ? (
              <>
                <button
                  className={styles.button}
                  data-variant="destructive"
                  type="button"
                  onClick={() => void remove()}
                >Delete for good</button>
                <button
                  className={styles.button}
                  type="button"
                  onClick={() => setIsRemoving(false)}
                >Keep</button>
              </>
            ) : null}
            {summary && !isRemoving ? (
              <Tooltip content="Delete" side="bottom">
                <button
                  aria-label="Delete"
                  className={styles.tool}
                  type="button"
                  onClick={() => setIsRemoving(true)}
                ><Trash2 size={15} /></button>
              </Tooltip>
            ) : null}
            {close}
            {end}
          </div>
          {isRemoving ? (
            <p className={styles.notice}>The file is removed from this computer. The chat keeps its message and shows the file as deleted.</p>
          ) : null}
          {failure ? <p className={styles.failure} role="alert">{failure}</p> : null}
          <div className={styles.body}>
            {file ? <MediaView file={file} /> : null}
            {!summary ? <p className={styles.muted}>No files match this filter.</p> : null}
          </div>
        </div>
      </div>
      <MediaBulkConfirm
        confirmed={confirmed}
        isDeleting={isDeleting}
        onClose={() => setConfirmed(null)}
        onConfirm={() => void removeSelected()}
      />
    </div>
  );
}
