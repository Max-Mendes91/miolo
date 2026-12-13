import { BotFace } from '@miolo/ui';
import styles from './workflow.module.css';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

interface WorkflowBoxBotProps {
  node: ContractsTypes.WorkflowBotNode;
  actions: WorkflowTypes.WorkflowBoxActions;
}

export function WorkflowBoxBot({ node, actions }: WorkflowBoxBotProps) {
  const chosen = actions.bots.find((each) => each.instanceId === node.instanceId && each.bot.id === node.botId);

  return (
    <label className={styles.bot}>
      {chosen ? (
        <BotFace
          body={chosen.bot.face.body}
          color={chosen.bot.face.color}
          mood="resting"
          size={22}
        />
      ) : null}
      <select
        aria-label="Bot"
        className={`${styles.select} nodrag`}
        value={chosen?.key ?? ''}
        onChange={(event) => {
          const picked = actions.bots.find((each) => each.key === event.target.value);

          actions.change({
            ...node,
            instanceId: picked?.instanceId ?? null,
            botId: picked?.bot.id ?? null,
          });
        }}
      >
        <option value="">Pick a bot</option>
        {actions.bots.map((each) => (
          <option
            key={each.key}
            value={each.key}
          >{`${each.bot.name} · ${each.space}`}</option>
        ))}
      </select>
    </label>
  );
}
