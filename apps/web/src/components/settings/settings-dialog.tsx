import { Dialog, DialogContent, Skeleton } from '@miolo/ui';
import { Bot, BotMessageSquare, Database, Info, KeyRound, LayoutGrid, Link2, Mic, PanelRight, Settings, Smartphone, StickyNote, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogExpand } from '../dialog/dialog-expand';
import frame from '../dialog/dialog-frame.module.css';
import styles from '../dialog/dialog.module.css';
import { SettingsAbout } from './settings-about';
import { SettingsAccounts } from './settings-accounts';
import { SettingsAi } from './settings-ai';
import { SettingsBots } from './settings-bots';
import { SettingsDock } from './settings-dock';
import { SettingsGeneral } from './settings-general';
import { SettingsModules } from './settings-modules';
import { SettingsNotes } from './settings-notes';
import { SettingsOutside } from './settings-outside';
import { SettingsPhone } from './settings-phone';
import { SettingsSpaces } from './settings-spaces';
import { SettingsStorage } from './settings-storage';
import { SettingsVoice } from './settings-voice';
import type { BotTarget, InstanceSummary, SystemInfo } from '@miolo/contracts';

const SETTINGS_TABS = [
  { id: 'general', label: 'General', icon: Settings, note: 'This computer\'s Miolo.' },
  { id: 'spaces', label: 'Spaces', icon: LayoutGrid, note: 'Everything Miolo looks after. Each has its own settings and bots.' },
  { id: 'accounts', label: 'Accounts', icon: Link2, note: 'Outside accounts your spaces read, such as mail, calendars and files. Kept on this computer only.' },
  { id: 'bots', label: 'Bots', icon: BotMessageSquare, note: 'Every bot reads this before its own instructions. A bot\'s own instructions win when they disagree.' },
  { id: 'ai', label: 'AI', icon: KeyRound, note: 'The models your bots think with. Kept on this computer only.' },
  { id: 'dock', label: 'Dock', icon: PanelRight, note: 'Your bots along the border of the screen, floating over other apps, even with this window closed.' },
  { id: 'notes', label: 'Notes', icon: StickyNote, note: 'Your own notes, written by hand. Nothing here calls a model.' },
  { id: 'voice', label: 'Voice', icon: Mic, note: 'Speak to your bots instead of typing. Your choice, for every bot on this computer.' },
  { id: 'phone', label: 'Phone', icon: Smartphone, note: 'Open Miolo on your phone, through your own private network.' },
  { id: 'outside', label: 'Outside agents', icon: Bot, note: 'Let coding agents on this computer, such as Claude Code or Codex, talk to the bots you choose.' },
  { id: 'storage', label: 'Storage', icon: Database, note: 'What Miolo keeps on this computer.' },
  { id: 'about', label: 'About', icon: Info, note: 'Miolo is Portuguese for "brains" and "the core".' },
] as const;

interface SettingsDialogProps {
  instances: InstanceSummary[];
  onClose: () => void;
  onChanged: () => Promise<void>;
  onOpen: (instanceId: string, editing: boolean) => void;
  onChat: (bot: BotTarget) => void;
  onMedia: (instanceId: string) => void;
  onWelcome: () => void;
  onAddSpace: () => void;
  isAtStorage: boolean;
}

export function SettingsDialog({ instances, isAtStorage, onClose, onChanged, onOpen, onChat, onMedia, onWelcome, onAddSpace }: SettingsDialogProps) {
  const [tabId, setTabId] = useState<(typeof SETTINGS_TABS)[number]['id']>(isAtStorage ? 'storage' : 'general');
  const [isExpanded, setIsExpanded] = useState(false);
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const tab = SETTINGS_TABS.find((candidate) => candidate.id === tabId) ?? SETTINGS_TABS[0];

  const reloadInfo = async () => {
    setInfo(await rpc.system.info());
  };

  useEffect(() => {
    void rpc.system.info().then(setInfo);
  }, []);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${styles.dialog} ${styles.settings}`}
        data-expanded={isExpanded || undefined}
        overlayClassName={frame.backdrop}
        title="Settings"
      >
        <div
          aria-label="Settings sections"
          className={styles.rail}
          role="tablist"
        >
          <h2 className={styles.railTitle}>Settings</h2>
          {SETTINGS_TABS.map(({ id, label, icon: Icon }) => (
            <button
              aria-selected={id === tabId}
              className={styles.tab}
              key={id}
              role="tab"
              type="button"
              onClick={() => setTabId(id)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
        <div className={styles.main}>
          <div className={styles.body}>
            <div className={styles.head}>
              <h2 className={styles.title}>{tab.label}</h2>
              <p className={styles.text}>{tab.note}</p>
            </div>
            {tabId === 'bots' ? <SettingsBots /> : null}
            {tabId === 'ai' ? <SettingsAi /> : null}
            {tabId === 'voice' ? <SettingsVoice /> : null}
            {tabId === 'phone' ? <SettingsPhone /> : null}
            {tabId === 'outside' ? <SettingsOutside /> : null}
            {tabId === 'accounts' ? <SettingsAccounts /> : null}
            {tabId === 'spaces' ? (
              <SettingsSpaces
                instances={instances}
                onAdd={onAddSpace}
                onChanged={onChanged}
                onOpen={onOpen}
              />
            ) : null}
            {tabId === 'spaces' && info ? (
              <SettingsModules
                info={info}
                onChanged={reloadInfo}
              />
            ) : null}
            {tabId === 'dock' && info ? (
              <SettingsDock
                dock={info.dock}
                notices={info.notices}
                onChanged={reloadInfo}
              />
            ) : null}
            {tabId === 'notes' && info ? (
              <SettingsNotes
                quickNote={info.quickNote}
                onChanged={reloadInfo}
              />
            ) : null}
            {(tabId === 'general' || tabId === 'about' || tabId === 'spaces' || tabId === 'dock' || tabId === 'notes') && !info ? (
              <Skeleton
                label="Loading"
                lines={3}
              />
            ) : null}
            {tabId === 'general' && info ? (
              <SettingsGeneral
                info={info}
                onChanged={reloadInfo}
                onWelcome={onWelcome}
              />
            ) : null}
            {tabId === 'storage' ? (
              <SettingsStorage
                instances={instances}
                onChat={onChat}
                onMedia={onMedia}
                onOpen={(instanceId) => onOpen(instanceId, false)}
              />
            ) : null}
            {tabId === 'about' && info ? <SettingsAbout info={info} /> : null}
          </div>
        </div>
        <DialogExpand
          isExpanded={isExpanded}
          onExpand={() => setIsExpanded((current) => !current)}
        />
        <button
          aria-label="Close"
          className={styles.close}
          type="button"
          onClick={onClose}
        >
          <X size={15} />
        </button>
      </DialogContent>
    </Dialog>
  );
}
