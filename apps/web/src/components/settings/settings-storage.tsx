import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, Button, COLOR_BY_ID, ModuleIcon, Skeleton } from '@miolo/ui';
import { File, LayoutGrid, RefreshCw } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { PanelDraftsClean } from '../panel/panel-drafts-clean';
import { PanelDraftsInfo } from '../panel/panel-drafts-info';
import { SettingsCopies } from './settings-copies';
import storage from './settings-storage.module.css';
import { SettingsToolDownloads } from './settings-tool-downloads';
import { SETTINGS_STORAGE_KINDS, SETTINGS_STORAGE_SHOWN } from './settings.constants';
import { settingsSize } from './settings.utils';
import type * as ContractsTypes from '@miolo/contracts';
import type { ReactNode } from 'react';

interface SettingsStorageRowProps {
  icon: ReactNode;
  name: string;
  note: ReactNode;
  size: number;
  largest: number | null;
  isNested?: boolean;
  action?: ReactNode;
  onClick: () => void;
}

function SettingsStorageRow({ icon, name, note, size, largest, isNested = false, action = null, onClick }: SettingsStorageRowProps) {
  return (
    <div className={`${styles.rowItem} ${storage.row} ${isNested ? storage.nested : ''}`}>
      <button
        className={storage.open}
        type="button"
        onClick={onClick}
      >
        <span className={storage.icon}>{icon}</span>
        <span className={styles.rowText}>
          {name}
          <span>{note}</span>
        </span>
        {largest ? <span className={storage.meter}><span style={{ width: `${Math.round(100 * size / largest)}%` }} /></span> : null}
        <span className={storage.size}>{settingsSize(size)}</span>
      </button>
      <span className={storage.action}>{action}</span>
    </div>
  );
}

interface SettingsStorageProps {
  instances: ContractsTypes.InstanceSummary[];
  onOpen: (instanceId: string) => void;
  onChat: (bot: ContractsTypes.BotTarget) => void;
  onMedia: (instanceId: string) => void;
}

export function SettingsStorage({ instances, onOpen, onChat, onMedia }: SettingsStorageProps) {
  const [measured, setMeasured] = useState<ContractsTypes.SystemStorage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [modules, setModules] = useState<ContractsTypes.ModuleSummary[]>([]);

  const measure = async (fresh: boolean) => {
    await rpc.system.storage({ fresh }).then((found) => {
      setMeasured(found);
      setFailure(null);
    }, () => setFailure('Miolo could not measure its folders.'));
    setIsMeasuring(false);
  };

  useEffect(() => {
    void rpc.system.storage({ fresh: false }).then(setMeasured, () => setFailure('Miolo could not measure its folders.'));
    void rpc.modules.list().then(setModules, () => undefined);
  }, []);

  if (!measured) {
    return (
      <>
        <SettingsCopies />
        {failure ? <p className={styles.error}>{failure}</p> : (
          <Skeleton
            label="Measuring"
            lines={4}
          />
        )}
      </>
    );
  }

  const spaceOf = (instanceId: string) => instances.find((instance) => instance.id === instanceId);
  const kinds = SETTINGS_STORAGE_KINDS.filter(({ kind }) => measured.kinds[kind] > 0);
  const spaces = measured.spaces.filter((space) => spaceOf(space.instanceId) && space.size > 0).slice(0, SETTINGS_STORAGE_SHOWN);

  return (
    <>
      <SettingsCopies />
      <div className={storage.top}>
        <div>
          <p className={storage.total}>{settingsSize(measured.total)}</p>
          <p className={storage.sub}>
            Measured at {new Date(measured.measuredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{measured.free === null ? '' : ` · ${settingsSize(measured.free)} free on this disk`}
          </p>
        </div>
        <Button
          disabled={isMeasuring}
          size="sm"
          variant="secondary"
          onClick={() => {
            setIsMeasuring(true);
            void measure(true);
          }}
        ><RefreshCw size={13} /> Measure again</Button>
      </div>
      {failure ? <p className={styles.error}>{failure}</p> : null}
      <div aria-hidden="true" className={storage.bar}>
        {kinds.map(({ kind, color }) => (
          <span
            key={kind}
            style={{ flex: measured.kinds[kind], background: COLOR_BY_ID.get(color)?.hex }}
          />
        ))}
      </div>
      <div className={storage.legend}>
        {kinds.map(({ kind, label, color }) => (
          <div className={storage.kind} key={kind}>
            <i style={{ background: COLOR_BY_ID.get(color)?.hex }} />
            <span>{label}</span>
            {settingsSize(measured.kinds[kind])}
            <small>{Math.round(100 * measured.kinds[kind] / Math.max(1, measured.total))}%</small>
          </div>
        ))}
      </div>
      {measured.kinds.tools > 0 ? (
        <SettingsToolDownloads
          size={measured.kinds.tools}
          onCleared={() => void measure(true)}
        />
      ) : null}
      <h3 className={storage.section}>Spaces</h3>
      <div className={styles.rows}>
        {spaces.map((space) => {
          const found = spaceOf(space.instanceId);
          const module = modules.find((candidate) => candidate.id === found?.module);
          const face = found?.bots[0]?.face;

          let icon: ReactNode = <LayoutGrid size={14} />;

          if (module) {
            icon = (
              <ModuleIcon
                icon={module.icon}
                name={module.name}
                size={16}
              />
            );
          } else if (face) {
            icon = (
              <BotFace
                body={face.body}
                color={face.color}
                mood="resting"
                size={20}
              />
            );
          }

          const bots = space.bots.flatMap((measuredBot) => {
            const bot = found?.bots.find((candidate) => candidate.id === measuredBot.botId);

            return bot ? [{ ...measuredBot, bot }] : [];
          });

          return (
            <Fragment key={space.instanceId}>
              <SettingsStorageRow
                icon={icon}
                largest={spaces[0]?.size ?? null}
                name={found?.label ?? space.instanceId}
                note={`${found?.bots.length ?? 0} ${found?.bots.length === 1 ? 'bot' : 'bots'}`}
                size={space.size}
                onClick={() => {
                  const firstBot = found?.bots[0];

                  if (space.instanceId === BOT_NO_SPACE && firstBot) {
                    onChat({ instanceId: space.instanceId, botId: firstBot.id });
                  } else {
                    onOpen(space.instanceId);
                  }
                }}
              />
              {bots.map(({ botId, size, drafts, bot }) => (
                <SettingsStorageRow
                  isNested
                  action={drafts > 0 ? (
                    <PanelDraftsClean
                      botName={bot.name}
                      size={drafts}
                      target={{ instanceId: space.instanceId, botId }}
                      onCleaned={() => void measure(true)}
                    />
                  ) : null}
                  icon={(
                    <BotFace
                      body={bot.face.body}
                      color={bot.face.color}
                      mood="resting"
                      size={20}
                    />
                  )}
                  key={botId}
                  largest={spaces[0]?.size ?? null}
                  name={bot.name}
                  note={drafts > 0 ? <>{settingsSize(drafts)} of drafts<PanelDraftsInfo /></> : 'Bot'}
                  size={size}
                  onClick={() => onChat({ instanceId: space.instanceId, botId })}
                />
              ))}
            </Fragment>
          );
        })}
      </div>
      {measured.files.length > 0 ? (
        <>
          <h3 className={storage.section}>Largest files</h3>
          <div className={styles.rows}>
            {measured.files.map((file) => (
              <SettingsStorageRow
                icon={<File size={14} />}
                key={file.fileId}
                largest={null}
                name={file.name}
                note={`${file.botName} · ${spaceOf(file.instanceId)?.label ?? ''}`}
                size={file.size}
                onClick={() => onMedia(file.instanceId)}
              />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
