import { Handle, Position } from '@xyflow/react';
import { Bell, Bot, GitBranch, Hand, Play, Timer } from 'lucide-react';
import { use } from 'react';
import { routineScheduleText } from '../routine/routine.utils';
import { WorkflowBoxBot } from './workflow-box-bot';
import { WorkflowBoxChat } from './workflow-box-chat';
import { WorkflowBoxContext } from './workflow-box-context';
import { WorkflowBoxEvent } from './workflow-box-event';
import styles from './workflow.module.css';
import { workflowScheduleOf, workflowSchedulePick } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

const WORKFLOW_BOX_TITLES = {
  trigger: { label: 'Trigger', icon: Timer },
  bot: { label: 'Bot', icon: Bot },
  condition: { label: 'Condition', icon: GitBranch },
  approval: { label: 'Approval', icon: Hand },
  end: { label: 'At the end', icon: Bell },
} as const;

const WORKFLOW_STEP_LABELS = {
  waiting: 'Waiting',
  running: 'Running…',
  asking: 'Waiting for you',
  done: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
} satisfies Record<ContractsTypes.WorkflowStep['status'], string>;

const WORKFLOW_PICK_KINDS = ['manual', 'daily', 'weekdays', 'hourly', 'other'] as const;

const WORKFLOW_RUN_TITLES = {
  all: 'Run workflow',
  event: 'Run with the last event',
  from: 'Run from this box, with what the last run left before it',
} as const;

interface WorkflowBoxTriggerProps {
  node: Extract<ContractsTypes.WorkflowNode, { kind: 'trigger' }>;
  actions: WorkflowTypes.WorkflowBoxActions;
}

function WorkflowBoxTrigger({ node, actions }: WorkflowBoxTriggerProps) {
  const pick = workflowSchedulePick(node.schedule);

  const set = (next: Partial<WorkflowTypes.WorkflowSchedulePick>) => {
    actions.change({
      ...node,
      on: null,
      schedule: workflowScheduleOf({ ...pick, ...next }, node.schedule),
    });
  };

  const first = actions.events.at(0);

  const listen = () => actions.change({
    ...node,
    schedule: null,
    on: {
      instanceId: first?.instanceId ?? '',
      kind: first?.kinds.at(0)?.id ?? '',
      words: '',
    },
  });

  return (
    <>
      <select
        aria-label="When"
        className={`${styles.select} nodrag`}
        value={node.on ? 'event' : pick.kind}
        onChange={(event) => (event.target.value === 'event' ? listen() : set({ kind: WORKFLOW_PICK_KINDS.find((each) => each === event.target.value) ?? 'manual' }))}
      >
        <option value="manual">Only when I press Run</option>
        <option
          disabled={!first && !node.on}
          value="event"
        >{first || node.on ? 'When something happens' : 'When something happens (no space has events yet)'}</option>
        <option value="daily">Every day at</option>
        <option value="weekdays">Weekdays at</option>
        <option value="hourly">Every few hours</option>
        {pick.kind === 'other' && node.schedule ? <option value="other">{routineScheduleText(node.schedule)}</option> : null}
      </select>
      {node.on ? (
        <WorkflowBoxEvent
          actions={actions}
          node={node}
          on={node.on}
        />
      ) : null}
      {!node.on && (pick.kind === 'daily' || pick.kind === 'weekdays') ? (
        <input
          aria-label="Time"
          className={`${styles.input} nodrag`}
          type="time"
          value={pick.time}
          onChange={(event) => set({ time: event.target.value })}
        />
      ) : null}
      {!node.on && pick.kind === 'hourly' ? (
        <label className={styles.inline}>
          {'Every '}
          <input
            aria-label="Hours"
            className={`${styles.input} ${styles.short} nodrag`}
            max={24}
            min={1}
            type="number"
            value={pick.hours}
            onChange={(event) => set({ hours: Number(event.target.value) || 1 })}
          />
          {' hours'}
        </label>
      ) : null}
    </>
  );
}

interface WorkflowBoxTextProps {
  value: string;
  label: string;
  onChange: (value: string) => void;
}

function WorkflowBoxText({ value, label, onChange }: WorkflowBoxTextProps) {
  return (
    <textarea
      aria-label={label}
      className={`${styles.text} nodrag nowheel`}
      placeholder={label}
      rows={3}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

interface WorkflowBoxConditionProps {
  node: Extract<ContractsTypes.WorkflowNode, { kind: 'condition' }>;
  actions: WorkflowTypes.WorkflowBoxActions;
}

function WorkflowBoxCondition({ node, actions }: WorkflowBoxConditionProps) {
  return (
    <>
      <WorkflowBoxText
        label="Go on with Yes when…"
        value={node.rule}
        onChange={(rule) => actions.change({ ...node, rule })}
      />
      <select
        aria-label="Model"
        className={`${styles.select} nodrag`}
        value={node.model ? `${node.model.provider}/${node.model.id}` : ''}
        onChange={(event) => {
          const model = actions.models.find((each) => `${each.provider}/${each.id}` === event.target.value);

          actions.change({ ...node, model: model ? { provider: model.provider, id: model.id } : null });
        }}
      >
        <option value="">Default model</option>
        {actions.models.map((model) => (
          <option
            key={`${model.provider}/${model.id}`}
            value={`${model.provider}/${model.id}`}
          >{model.name}</option>
        ))}
      </select>
    </>
  );
}

interface WorkflowBoxEndProps {
  node: Extract<ContractsTypes.WorkflowNode, { kind: 'end' }>;
  actions: WorkflowTypes.WorkflowBoxActions;
}

function WorkflowBoxEnd({ node, actions }: WorkflowBoxEndProps) {
  return (
    <>
      <select
        aria-label="Where"
        className={`${styles.select} nodrag`}
        value={node.target}
        onChange={(event) => actions.change({ ...node, target: event.target.value === 'chat' ? 'chat' : 'notice' })}
      >
        <option value="notice">A notice in Miolo</option>
        <option value="chat">A message in a bot's chat</option>
      </select>
      {node.target === 'chat' ? (
        <WorkflowBoxBot
          actions={actions}
          node={node}
        />
      ) : null}
      <WorkflowBoxText
        label="A line to add (optional)"
        value={node.text}
        onChange={(text) => actions.change({ ...node, text })}
      />
    </>
  );
}

interface WorkflowBoxFieldsProps {
  node: ContractsTypes.WorkflowNode;
  actions: WorkflowTypes.WorkflowBoxActions;
}

function WorkflowBoxFields({ node, actions }: WorkflowBoxFieldsProps) {
  if (node.kind === 'trigger') {
    return (
      <WorkflowBoxTrigger
        actions={actions}
        node={node}
      />
    );
  }

  if (node.kind === 'bot') {
    return (
      <>
        <WorkflowBoxBot
          actions={actions}
          node={node}
        />
        <WorkflowBoxChat
          actions={actions}
          node={node}
        />
        <WorkflowBoxText
          label="What should it do?"
          value={node.task}
          onChange={(task) => actions.change({ ...node, task })}
        />
      </>
    );
  }

  if (node.kind === 'condition') {
    return (
      <WorkflowBoxCondition
        actions={actions}
        node={node}
      />
    );
  }

  if (node.kind === 'approval') {
    return (
      <WorkflowBoxText
        label="What should Miolo ask you?"
        value={node.question}
        onChange={(question) => actions.change({ ...node, question })}
      />
    );
  }

  return (
    <WorkflowBoxEnd
      actions={actions}
      node={node}
    />
  );
}

interface WorkflowBoxResultProps {
  node: ContractsTypes.WorkflowNode;
  step: ContractsTypes.WorkflowStep;
  actions: WorkflowTypes.WorkflowBoxActions;
}

function WorkflowBoxResult({ node, step, actions }: WorkflowBoxResultProps) {
  if (step.status === 'asking' && actions.runId) {
    return (
      <div className={styles.actions}>
        <button
          className={`${styles.button} ${styles.primary} nodrag`}
          type="button"
          onClick={() => actions.answer(node.id, true)}
        >Approve</button>
        <button
          className={`${styles.button} nodrag`}
          type="button"
          onClick={() => actions.answer(node.id, false)}
        >Reject</button>
      </div>
    );
  }

  const shown = node.kind === 'condition' && step.output ? `Answer: ${step.output}` : step.error ?? step.output;

  return shown ? (
    <div
      className={`${styles.result} nowheel`}
      data-failed={step.status === 'failed' || undefined}
    >{shown}</div>
  ) : null;
}

interface WorkflowBoxProps {
  data: WorkflowTypes.WorkflowBoxData;
  selected: boolean;
}

export function WorkflowBox({ data, selected }: WorkflowBoxProps) {
  const actions = use(WorkflowBoxContext);
  const { node, step } = data;
  const { label, icon: Icon } = WORKFLOW_BOX_TITLES[node.kind];
  let runTitle: keyof typeof WORKFLOW_RUN_TITLES = 'from';

  if (node.kind === 'trigger') {
    runTitle = node.on ? 'event' : 'all';
  }

  if (!actions) {
    return null;
  }

  return (
    <div
      className={styles.box}
      data-kind={node.kind}
      data-selected={selected || undefined}
      data-status={step?.status}
    >
      {node.kind === 'trigger' ? null : (
        <Handle
          className={styles.port}
          position={Position.Left}
          type="target"
        />
      )}
      <div className={styles.boxHead}>
        <Icon size={13} />
        <span>{label}</span>
        {step && step.status !== 'waiting' ? <span className={styles.state}>{WORKFLOW_STEP_LABELS[step.status]}</span> : null}
        {node.kind === 'end' ? null : (
          <button
            aria-label={node.kind === 'trigger' ? 'Run workflow' : 'Run from this box'}
            className={`${styles.run} nodrag`}
            disabled={actions.isRunning}
            title={WORKFLOW_RUN_TITLES[runTitle]}
            type="button"
            onClick={() => actions.runFrom(node.id)}
          ><Play size={11} /></button>
        )}
      </div>
      <div className={styles.fields}>
        <WorkflowBoxFields
          actions={actions}
          node={node}
        />
      </div>
      {step ? (
        <WorkflowBoxResult
          actions={actions}
          node={node}
          step={step}
        />
      ) : null}
      {node.kind === 'condition' ? (
        <>
          <Handle
            className={styles.port}
            data-branch="yes"
            id="yes"
            position={Position.Right}
            style={{ top: '38%' }}
            type="source"
          />
          <span className={styles.branch} style={{ top: '38%' }}>Yes</span>
          <Handle
            className={styles.port}
            data-branch="no"
            id="no"
            position={Position.Right}
            style={{ top: '72%' }}
            type="source"
          />
          <span className={styles.branch} style={{ top: '72%' }}>No</span>
        </>
      ) : null}
      {node.kind === 'condition' || node.kind === 'end' ? null : (
        <Handle
          className={styles.port}
          position={Position.Right}
          type="source"
        />
      )}
    </div>
  );
}
