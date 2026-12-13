import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { mediaSize } from '../media/media.utils';
import { panelBotFilesWhen } from './panel-bot-files.utils';
import styles from './panel-bot-page.module.css';
import { PanelDraftsClean } from './panel-drafts-clean';
import { PanelDraftsInfo } from './panel-drafts-info';
import type { BotSettings, BotStorage } from '@miolo/contracts';

const PANEL_FILES_SORTS = ['Newest', 'Largest'] as const;

interface PanelBotFilesProps {
  instanceId: string;
  botId: string;
  draft: BotSettings;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotFiles({ instanceId, botId, draft, onChange }: PanelBotFilesProps) {
  const [storage, setStorage] = useState<BotStorage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [sort, setSort] = useState<(typeof PANEL_FILES_SORTS)[number]>('Newest');
  const [freed, setFreed] = useState<number | null>(null);
  const [measuredAt, setMeasuredAt] = useState(0);

  useEffect(() => {
    const live = { on: true };

    void (async () => {
      try {
        const found = await rpc.bots.storage({ instanceId, botId });

        if (live.on) {
          setStorage(found);
        }
      } catch (error) {
        if (live.on) {
          setFailure(String(error));
        }
      }
    })();

    return () => {
      live.on = false;
    };
  }, [instanceId, botId, measuredAt]);

  const parts = storage ? [
    { label: 'Chat history', note: 'Messages and tool results', size: storage.chatHistory },
    { label: 'Results', note: 'What it made for you', size: storage.results },
    { label: 'Drafts', note: 'Attempts, downloads and temporary files', size: storage.drafts },
    { label: 'Tools', note: 'Programs and skills it installed', size: storage.tools },
    { label: 'Attachments', note: 'Files you sent in the chat', size: storage.attachments },
    { label: 'Other files', note: 'Everything else in its folder', size: storage.other },
    { label: 'Artifacts', note: 'Pages and boards it made in this space', size: storage.artifacts },
    { label: 'Memory', note: 'What it remembers about you', size: storage.memory },
  ] : [];

  const chats = [...storage?.chats ?? []].sort((left, right) => (sort === 'Largest' ? right.size - left.size : (right.at ?? 0) - (left.at ?? 0)));

  return (
    <>
      <section>
        <h3 className={styles.groupTitle}>Stored for this bot</h3>
        <div className={styles.panel}>
          {storage ? null : <p className={styles.empty}>{failure ?? 'Measuring…'}</p>}
          {parts.map(({ label, note, size }) => (
            <div className={styles.row} key={label}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{label}{label === 'Drafts' ? <PanelDraftsInfo /> : null}</span>
                <span className={styles.rowNote}>{note}</span>
              </span>
              <span className={styles.side}>{mediaSize(size)}</span>
              {label === 'Drafts' ? (
                <PanelDraftsClean
                  botName={draft.name}
                  size={size}
                  target={{ instanceId, botId }}
                  onCleaned={(bytes) => {
                    setFreed(bytes);
                    setMeasuredAt(Date.now());
                  }}
                />
              ) : null}
            </div>
          ))}
          {storage ? (
            <label className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Clean drafts on its own</span>
                <span className={styles.rowNote}>Once a day, deletes drafts nothing has touched for 30 days</span>
              </span>
              <input
                aria-checked={draft.draftsAutoClean}
                aria-label="Clean drafts on its own"
                checked={draft.draftsAutoClean}
                className={styles.switch}
                role="switch"
                type="checkbox"
                onChange={(event) => onChange({ draftsAutoClean: event.target.checked })}
              />
            </label>
          ) : null}
        </div>
        {freed === null ? null : <output className={styles.hint}>{mediaSize(freed)} freed.</output>}
      </section>
      {storage ? (
        <section>
          <h3 className={styles.groupTitle}>Chats</h3>
          <div className={styles.sorts}>
            {PANEL_FILES_SORTS.map((name) => (
              <button
                aria-pressed={sort === name}
                className={styles.sort}
                key={name}
                type="button"
                onClick={() => setSort(name)}
              >{name}</button>
            ))}
          </div>
          <div className={styles.panel}>
            {chats.map((chat) => (
              <div className={styles.row} key={chat.name}>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{chat.name}</span>
                  <span className={styles.rowNote}>{chat.at ? panelBotFilesWhen(chat.at) : 'No messages'}</span>
                </span>
                <span className={styles.side}>{mediaSize(chat.size)}</span>
              </div>
            ))}
          </div>
          <p className={styles.hint}>Each chat's size is its share of the chat history.</p>
        </section>
      ) : null}
    </>
  );
}
