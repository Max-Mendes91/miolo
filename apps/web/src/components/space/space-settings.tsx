import { BotFace } from '@miolo/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../../hooks/use-settings';
import { chatBotMood } from '../chat/chat.utils';
import { MemoryPane } from '../memory/memory-pane';
import styles from '../panel/panel-bot-page.module.css';
import { PanelCard } from '../panel/panel-card';
import { PanelSettings } from '../panel/panel-settings';
import { SpaceRemove } from './space-remove';
import { SpaceStorage } from './space-storage';
import type { InstanceSummary } from '@miolo/contracts';

interface SpaceSettingsProps {
  instance: InstanceSummary;
  onBack: (() => void) | null;
  onBot: (botId: string) => void;
  onChanged: () => Promise<void>;
  onRemoved: (removing: Promise<void>) => Promise<void>;
}

export function SpaceSettings({ instance, onBack, onBot, onChanged, onRemoved }: SpaceSettingsProps) {
  const { settings, reload } = useSettings(instance.id);
  const [saved, setSaved] = useState(0);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.who}>
          <strong>{instance.label} settings</strong>
          <small>{instance.module} · {instance.enabled ? 'on' : 'off'} · {instance.bots.length === 1 ? '1 bot' : `${instance.bots.length} bots`}</small>
        </span>
        {onBack ? (
          <button
            className={styles.back}
            type="button"
            onClick={onBack}
          ><ChevronLeft size={14} />Chat</button>
        ) : null}
      </header>
      <div className={styles.body}>
        <div className={styles.column}>
          <section>
            <h3 className={styles.groupTitle}>Space</h3>
            <PanelCard instance={instance} onChanged={onChanged} />
          </section>
          {settings ? (
            <section>
              <h3 className={styles.groupTitle}>Settings</h3>
              <PanelSettings
                isRows
                instanceId={instance.id}
                key={saved}
                stored={settings}
                onSaved={async () => {
                  await reload();
                  setSaved(saved + 1);
                }}
              />
            </section>
          ) : null}
          {instance.bots.length > 0 ? (
            <section>
              <h3 className={styles.groupTitle}>Bots</h3>
              <div className={styles.panel}>
                {instance.bots.map((bot) => (
                  <button
                    className={styles.row}
                    key={bot.id}
                    type="button"
                    onClick={() => onBot(bot.id)}
                  >
                    <BotFace
                      body={bot.face.body}
                      color={bot.face.color}
                      mood={chatBotMood(bot)}
                      size={20}
                    />
                    <span className={styles.rowText}><span className={styles.rowTitle}>{bot.name}</span></span>
                    <span className={styles.side}>{bot.on ? 'on' : 'off'}</span>
                    <ChevronRight className={styles.chevron} size={14} />
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          {instance.bots.length > 0 ? (
            <section>
              <h3 className={styles.groupTitle}>Memory of the space</h3>
              <MemoryPane
                botId={null}
                instanceId={instance.id}
                name={instance.label}
              />
            </section>
          ) : null}
          <section>
            <h3 className={styles.groupTitle}>Storage</h3>
            <SpaceStorage instance={instance} />
          </section>
          <section>
            <h3 className={styles.groupTitle}>Danger</h3>
            <SpaceRemove
              instanceId={instance.id}
              label={instance.label}
              onRemoved={onRemoved}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
