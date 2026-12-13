import { BotFace, Button } from '@miolo/ui';
import { Activity, Brain, CalendarClock, Cpu, FileText, FolderOpen, KeyRound, LayoutGrid, LifeBuoy, ListChecks, Pencil, Plug, Settings2, ShieldCheck, Sparkles, Wallet, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBotShared } from '../../hooks/use-bot-shared';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import backdrop from '../chat/chat-backdrop.module.css';
import { chatBotStyle } from '../chat/chat.utils';
import { mediaSize } from '../media/media.utils';
import { UsageDialog } from '../usage/usage-dialog';
import styles from './panel-bot-page.module.css';
import { PanelBotRow } from './panel-bot-row';
import { panelBotSkillsSummary } from './panel-bot-skills.utils';
import { PanelBotText } from './panel-bot-text';
import { PanelBotView } from './panel-bot-view';
import { PANEL_PERMISSIONS } from './panel.constants';
import type { PanelBotCounts, PanelBotView as PanelBotViewName } from '../../types/panel.types';
import type { BotSettings, ProviderModel } from '@miolo/contracts';

const PANEL_BOT_TITLES = {
  face: 'Look',
  model: 'Model',
  backup: 'Backup model',
  instructions: 'Instructions',
  memories: 'Memories',
  skills: 'Skills',
  spaces: 'Spaces it looks after',
  routines: 'Routines',
  todos: 'Todos',
  activity: 'Activity',
  keys: 'Keys',
  files: 'Files',
  usage: 'Usage',
  permissions: 'Permissions',
  advanced: 'Advanced',
  servers: 'MCP servers',
} satisfies Record<PanelBotViewName, string>;

interface PanelBotPageProps {
  instanceId: string;
  spaceLabel: string;
  botId: string | null;
  isBeside?: boolean;
  stored: BotSettings;
  models: ProviderModel[];
  onSaved: (botId: string) => void;
  onCreated?: (botId: string) => void;
  onBack: (() => void) | null;
  page: PanelBotViewName | null;
}

export function PanelBotPage({ instanceId, spaceLabel, botId, isBeside = false, stored, models, onSaved, onCreated, onBack, page }: PanelBotPageProps) {
  const [values, setValues] = useState(stored);
  const [storedOn, setStoredOn] = useState(stored.on);
  const [view, setView] = useState<PanelBotViewName | null>(page);
  const [failure, setFailure] = useState<string | null>(null);

  const [counts, setCounts] = useState<PanelBotCounts>({
    memories: null,
    routines: null,
    todos: null,
    files: null,
    skills: null,
    learning: null,
  });

  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef(values);
  const shared = useBotShared(instanceId, botId);

  if (stored.on !== storedOn) {
    setStoredOn(stored.on);
    setValues((current) => ({ ...current, on: stored.on }));
  }

  useEffect(() => {
    latest.current = values;
  }, [values]);

  useEffect(() => {
    if (!botId || view !== null) {
      return;
    }

    let alive = true;
    const target = { instanceId, botId };

    void Promise.all([
      rpc.memories.list({ ...target }).catch(() => null),
      rpc.routines.list({ ...target }).catch(() => null),
      rpc.todos.list(target).catch(() => null),
      rpc.bots.storage(target).catch(() => null),
      rpc.bots.skillCatalog(target).catch(() => null),
    ]).then(([memories, routines, todos, storage, skills]) => {
      if (alive) {
        setCounts({
          memories: memories?.memories.length ?? null,
          routines: routines?.length ?? null,
          todos: todos?.filter((todo) => !todo.isDone).length ?? null,
          files: storage
            ? storage.chatHistory + storage.attachments + storage.results + storage.drafts + storage.tools + storage.other + storage.artifacts + storage.memory
            : null,
          skills,
          learning: memories?.learning ?? null,
        });
      }
    });

    return () => {
      alive = false;
    };
  }, [instanceId, botId, view]);

  const attempt = async (action: () => Promise<void>, undo: () => void) => {
    try {
      await action();
    } catch (error) {
      const fields = settingsFailure.safeParse(error);

      undo();
      setFailure(fields.success ? Object.values(fields.data.data.fields).map((field) => field.message).join(' ') : String(error));
    }
  };

  const change = (patch: Partial<BotSettings>) => {
    if (patch.name?.trim() === '') {
      setFailure('The name can\'t be empty.');

      return;
    }

    const before = latest.current;
    const next = { ...before, ...patch };

    latest.current = next;
    setValues(next);
    setFailure(null);

    if (!botId) {
      return;
    }

    const restored = Object.fromEntries(Object.entries(before).filter(([key]) => key in patch));

    queue.current = queue.current.then(() => attempt(async () => {
      await rpc.bots.settings.set({
        instanceId,
        botId,
        values: next,
      });
      onSaved(botId);
    }, () => setValues((current) => {
      latest.current = { ...current, ...restored };

      return latest.current;
    })));
  };

  const create = () => {
    setFailure(null);
    void attempt(async () => onCreated?.((await rpc.bots.create({ instanceId, values })).botId), () => undefined);
  };

  const modelName = (model: BotSettings['model']) => models.find((candidate) => candidate.provider === model?.provider && candidate.id === model.id)?.name ?? model?.id ?? null;
  const serversOn = values.inherit.includes('mcp') ? values.sharedMcp?.length ?? shared.servers?.length ?? 0 : 0;
  const spacesLooked = new Set([instanceId, ...values.spaces]).size;
  const countText = (count: number | null, word: string) => (count === null ? undefined : `${count} ${word}`);
  const alert = failure ? <p className={styles.hint} role="alert">{failure}</p> : null;

  if (view !== null) {
    return (
      <div className={styles.page}>
        <header className={styles.pageHead}>
          <button
            aria-label="Back to bot settings"
            className={styles.back}
            type="button"
            onClick={() => setView(null)}
          >‹</button>
          <strong>{PANEL_BOT_TITLES[view]}</strong>
        </header>
        <div className={styles.body}>
          <div className={styles.column}>
            <PanelBotView
              botId={botId}
              instanceId={instanceId}
              learning={counts.learning}
              models={models}
              shared={shared}
              values={values}
              view={view}
              onChange={change}
            />
            {alert}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header
        className={`${styles.head} ${backdrop.layer}`}
        data-backdrop={values.backdrop}
        style={chatBotStyle(values.face.color)}
      >
        <button
          aria-label="Change look"
          className={styles.face}
          title="Change look: face, colour and chat backdrop"
          type="button"
          onClick={() => setView('face')}
        >
          <BotFace
            body={values.face.body}
            color={values.face.color}
            mood="resting"
            size={56}
          />
          <Pencil className={styles.pencil} size={14} />
        </button>
        <span className={styles.who}>
          <PanelBotText
            className={styles.nameInput}
            label="Name"
            placeholder="A short name"
            value={values.name}
            onCommit={(name) => change({ name })}
          />
          <small>{spaceLabel}{botId ? '' : ' · new bot'}</small>
          <button
            className={styles.lookButton}
            type="button"
            onClick={() => setView('face')}
          ><i className={styles.lookDot} />Look · face, colour and backdrop</button>
        </span>
        <input
          aria-checked={values.on}
          aria-label="On"
          checked={values.on}
          className={styles.switch}
          role="switch"
          title="Off stops its chat and its routines"
          type="checkbox"
          onChange={(event) => change({ on: event.target.checked })}
        />
        {onBack ? (
          <button
            className={styles.back}
            type="button"
            onClick={onBack}
          >{isBeside ? <X size={14} /> : 'Chat'}</button>
        ) : null}
      </header>
      <div className={styles.body}>
        <div className={styles.column}>
          <section>
            <h3 className={styles.groupTitle}>Brain</h3>
            <div className={styles.panel}>
              <PanelBotRow
                Icon={Cpu}
                label="Model"
                value={`${modelName(values.model) ?? 'Default'}${values.thinking ? ` · ${values.thinking}` : ''}`}
                onOpen={() => setView('model')}
              />
              <PanelBotRow
                Icon={LifeBuoy}
                label="Backup model"
                value={modelName(values.fallback) ?? 'None'}
                onOpen={() => setView('backup')}
              />
              <PanelBotRow
                Icon={FileText}
                label="Instructions"
                value={values.instructions.trim() ? 'Written' : 'Empty'}
                onOpen={() => setView('instructions')}
              />
            </div>
          </section>
          <section>
            <h3 className={styles.groupTitle}>Knows</h3>
            <div className={styles.panel}>
              {botId ? (
                <PanelBotRow
                  Icon={Brain}
                  label="Memories"
                  value={countText(counts.memories, 'saved')}
                  onOpen={() => setView('memories')}
                />
              ) : null}
              <PanelBotRow
                Icon={Sparkles}
                label="Skills"
                value={panelBotSkillsSummary(values, botId ? counts.skills : null, shared.skills?.length ?? null)}
                onOpen={() => setView('skills')}
              />
              <PanelBotRow
                Icon={Plug}
                label="MCP servers"
                value={shared.servers ? `${serversOn} of ${shared.servers.length}` : undefined}
                onOpen={() => setView('servers')}
              />
              {botId ? (
                <PanelBotRow
                  Icon={FolderOpen}
                  label="Files"
                  value={counts.files === null ? undefined : mediaSize(counts.files)}
                  onOpen={() => setView('files')}
                />
              ) : null}
              <PanelBotRow
                Icon={LayoutGrid}
                label="Spaces it looks after"
                value={String(spacesLooked)}
                onOpen={() => setView('spaces')}
              />
            </div>
          </section>
          {botId ? (
            <section>
              <h3 className={styles.groupTitle}>Does</h3>
              <div className={styles.panel}>
                <PanelBotRow
                  Icon={CalendarClock}
                  label="Routines"
                  value={countText(counts.routines, '')}
                  onOpen={() => setView('routines')}
                />
                <PanelBotRow
                  Icon={ListChecks}
                  label="Todos"
                  value={countText(counts.todos, 'open')}
                  onOpen={() => setView('todos')}
                />
                <PanelBotRow
                  Icon={Activity}
                  label="Activity"
                  onOpen={() => setView('activity')}
                />
                <UsageDialog
                  initialBot={{ instanceId, botId }}
                  trigger={<PanelBotRow Icon={Wallet} label="Usage" />}
                />
              </div>
            </section>
          ) : null}
          <section>
            <h3 className={styles.groupTitle}>Rules</h3>
            <div className={styles.panel}>
              {botId ? (
                <PanelBotRow
                  Icon={KeyRound}
                  label="Keys"
                  onOpen={() => setView('keys')}
                />
              ) : null}
              <PanelBotRow
                Icon={ShieldCheck}
                label="Permissions"
                value={PANEL_PERMISSIONS[values.permission].title}
                onOpen={() => setView('permissions')}
              />
              {botId ? (
                <PanelBotRow
                  Icon={Settings2}
                  label="Advanced"
                  onOpen={() => setView('advanced')}
                />
              ) : null}
            </div>
          </section>
          {alert}
        </div>
      </div>
      {botId ? null : (
        <footer className={styles.save}>
          <span />
          <Button
            size="sm"
            type="button"
            onClick={create}
          >Create bot</Button>
        </footer>
      )}
    </div>
  );
}
