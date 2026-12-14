import { BOT_GLOBAL_INSTRUCTIONS_MAX } from '@miolo/contracts';
import { Skeleton } from '@miolo/ui';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import dialog from '../dialog/dialog.module.css';
import styles from './settings-bots.module.css';
import type { SystemBotInstructions } from '@miolo/contracts';

export function SettingsBots() {
  const [saved, setSaved] = useState<SystemBotInstructions | null>(null);
  const [text, setText] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const unsaved = useRef<string | null>(null);

  useEffect(() => {
    void rpc.system.botInstructions.get().then((loaded) => {
      setSaved(loaded);
      setText(loaded.text);
    });

    return () => {
      if (unsaved.current !== null) {
        void rpc.system.botInstructions.set({ text: unsaved.current });
      }
    };
  }, []);

  if (!saved) {
    return (
      <Skeleton
        label="Loading"
        lines={3}
      />
    );
  }

  const save = async () => {
    if (text === saved.text) {
      return;
    }

    unsaved.current = null;
    setFailure(null);

    try {
      await rpc.system.botInstructions.set({ text });
      setSaved(await rpc.system.botInstructions.get());
    } catch {
      setFailure('The instructions were not saved.');
    }
  };

  return (
    <div className={styles.field}>
      <textarea
        aria-label="Instructions for every bot"
        className={styles.textarea}
        maxLength={BOT_GLOBAL_INSTRUCTIONS_MAX}
        placeholder="Facts and rules every bot should know: what to call you, the language to write in, how dates look."
        value={text}
        onBlur={() => void save()}
        onChange={(event) => {
          setText(event.target.value);
          unsaved.current = event.target.value === saved.text ? null : event.target.value;
        }}
      />
      <div className={styles.meta}>
        <span>Used by {saved.used} of {saved.total} bots. Turn it off for one bot in its Instructions.</span>
        <span>{text.length} / {BOT_GLOBAL_INSTRUCTIONS_MAX}</span>
      </div>
      {failure ? <p className={dialog.error}>{failure}</p> : null}
    </div>
  );
}
