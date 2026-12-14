import { ActivityList } from '../activity/activity-list';
import { MemoryPane } from '../memory/memory-pane';
import { RoutineList } from '../routine/routine-list';
import { TodoList } from '../todo/todo-list';
import { PanelBotAdvanced } from './panel-bot-advanced';
import { PanelBotFiles } from './panel-bot-files';
import { PanelBotModel } from './panel-bot-model';
import styles from './panel-bot-page.module.css';
import { PanelBotPermissions } from './panel-bot-permissions';
import { PanelBotProfile } from './panel-bot-profile';
import { PanelBotSecrets } from './panel-bot-secrets';
import { PanelBotShared } from './panel-bot-shared';
import { PanelBotSkills } from './panel-bot-skills';
import { PanelBotSpaces } from './panel-bot-spaces';
import { PanelBotText } from './panel-bot-text';
import { PanelBotUsage } from './panel-bot-usage';
import type { useBotShared } from '../../hooks/use-bot-shared';
import type { PanelBotView as PanelBotViewName } from '../../types/panel.types';
import type { BotSettings, MemoryLearning, ProviderModel } from '@miolo/contracts';

interface PanelBotViewProps {
  view: PanelBotViewName;
  instanceId: string;
  learning: MemoryLearning | null;
  botId: string | null;
  values: BotSettings;
  models: ProviderModel[];
  shared: ReturnType<typeof useBotShared>;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotView({ view, instanceId, learning, botId, values, models, shared, onChange: change }: PanelBotViewProps) {
  if (view === 'face') {
    return <PanelBotProfile draft={values} onChange={change} />;
  }

  if (view === 'model' || view === 'backup') {
    return (
      <PanelBotModel
        draft={values}
        models={models}
        part={view}
        onChange={change}
      />
    );
  }

  if (view === 'instructions') {
    return (
      <div className={styles.panel}>
        <div className={styles.block}>
          <PanelBotText
            multiline
            className={styles.textarea}
            label="Instructions"
            placeholder="What it does, how it talks, what to check first."
            value={values.instructions}
            onCommit={(instructions) => change({ instructions })}
          />
        </div>
        <label className={styles.row}>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>Use the instructions for every bot</span>
            <span className={styles.rowNote}>Written once in Settings, Bots. Its own instructions above win when they disagree.</span>
          </span>
          <input
            aria-checked={values.globalInstructions}
            aria-label="Use the instructions for every bot"
            checked={values.globalInstructions}
            className={styles.switch}
            role="switch"
            type="checkbox"
            onChange={(event) => change({ globalInstructions: event.target.checked })}
          />
        </label>
      </div>
    );
  }

  if (view === 'skills' && botId) {
    return (
      <PanelBotSkills
        botId={botId}
        draft={values}
        instanceId={instanceId}
        onChange={change}
      />
    );
  }

  if (view === 'skills' || view === 'servers') {
    return (
      <PanelBotShared
        draft={values}
        kind={view === 'skills' ? 'skills' : 'mcp'}
        shared={shared}
        onChange={change}
      />
    );
  }

  if (view === 'spaces') {
    return (
      <PanelBotSpaces
        draft={values}
        instanceId={instanceId}
        onChange={change}
      />
    );
  }

  if (view === 'permissions') {
    return (
      <PanelBotPermissions
        draft={values}
        instanceId={instanceId}
        learning={learning}
        target={botId ? { instanceId, botId } : null}
        onChange={change}
      />
    );
  }

  if (!botId) {
    return null;
  }

  if (view === 'keys') {
    return (
      <>
        <p className={styles.hint}>Keys this bot asked you for in the chat, and the hosts each one is sent to.</p>
        <PanelBotSecrets botId={botId} instanceId={instanceId} />
      </>
    );
  }

  if (view === 'files') {
    return (
      <PanelBotFiles
        botId={botId}
        draft={values}
        instanceId={instanceId}
        onChange={change}
      />
    );
  }

  if (view === 'usage') {
    return <PanelBotUsage botId={botId} instanceId={instanceId} />;
  }

  if (view === 'advanced') {
    return (
      <PanelBotAdvanced
        botId={botId}
        draft={values}
        instanceId={instanceId}
        onChange={change}
      />
    );
  }

  const bot = { botId, botName: values.name, instanceId };

  if (view === 'memories') {
    return (
      <MemoryPane
        botId={botId}
        instanceId={instanceId}
        name={values.name}
      />
    );
  }

  if (view === 'routines') {
    return <RoutineList {...bot} />;
  }

  if (view === 'todos') {
    return <TodoList {...bot} />;
  }

  return <ActivityList {...bot} />;
}
