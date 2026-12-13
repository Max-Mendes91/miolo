import { WORKFLOW_ROUNDS_MAX } from '@miolo/contracts';
import { Errors, errorsReason } from '@miolo/errors';
import { match } from 'ts-pattern';
import { WORKFLOW_CHAT_NAME_MAX, WORKFLOW_ENDED_KEPT, WORKFLOW_TEST_NOTE } from './workflow.constants';
import { workflowBackEdges, workflowDownstream, workflowForward, workflowRunSave } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

function workflowRunStepOf(run: ContractsTypes.WorkflowRun, nodeId: string): ContractsTypes.WorkflowStep {
  const step = run.steps.find((each) => each.nodeId === nodeId);

  if (!step) {
    throw new Errors.INTERNAL_ERROR({ internal: `The run has no step for box ${nodeId}.` });
  }

  return step;
}

function workflowRunIsLive(run: ContractsTypes.WorkflowRun, edge: ContractsTypes.WorkflowEdge): boolean {
  const source = workflowRunStepOf(run, edge.from);

  return source.status === 'done' && (edge.branch === null || source.output === edge.branch);
}

function workflowRunForward(walk: WorkflowTypes.WorkflowWalk): ContractsTypes.WorkflowEdge[] {
  const back = workflowBackEdges(walk.workflow);

  return walk.workflow.edges.filter((edge) => !back.has(edge.id));
}

function workflowRunInputs(walk: WorkflowTypes.WorkflowWalk, nodeId: string): WorkflowTypes.WorkflowInput[] {
  const { workflow, active, deps } = walk;

  const found = workflowRunForward(walk).filter((edge) => edge.to === nodeId && workflowRunIsLive(active.run, edge)).flatMap((edge) => {
    const source = workflow.nodes.find((node) => node.id === edge.from);

    if (source?.kind === 'bot') {
      const name = source.instanceId && source.botId ? deps.botName({ instanceId: source.instanceId, botId: source.botId }) : null;

      return [{ name: name ?? 'A bot', text: workflowRunStepOf(active.run, edge.from).output ?? '' }];
    }

    if (source?.kind === 'trigger') {
      const event = workflowRunStepOf(active.run, edge.from).output ?? '';

      return event ? [{ name: 'What happened', text: event }] : [];
    }

    return source?.kind === 'condition' || source?.kind === 'approval' ? workflowRunInputs(walk, source.id) : [];
  });

  const note = active.run.notes[nodeId];

  return note ? [...found, { name: 'The check on your last try', text: note }] : found;
}

function workflowRunPersist(walk: WorkflowTypes.WorkflowWalk) {
  workflowRunSave(walk.deps, walk.active.run);
}

function workflowRunChatName(name: string, at: number): string {
  const parts = new Map(new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at).map((part) => [part.type, part.value]));

  const when = `${parts.get('day')} ${parts.get('month')} ${parts.get('hour')}:${parts.get('minute')}`;

  return `${name.slice(0, WORKFLOW_CHAT_NAME_MAX - when.length - 3).trim()} · ${when}`;
}

async function workflowRunConversation(
  walk: WorkflowTypes.WorkflowWalk,
  node: ContractsTypes.WorkflowBotNode,
  target: WorkflowTypes.WorkflowNewConversationParams,
): Promise<number | undefined> {
  const { run } = walk.active;
  const key = `${target.instanceId}/${target.botId}`;
  const opened = new Map(Object.entries(run.conversations)).get(key);

  if (opened !== undefined || node.kind !== 'bot' || node.chat !== 'new') {
    return opened;
  }

  const conversationId = await walk.deps.newConversation(target);

  run.conversations[key] = conversationId;
  workflowRunPersist(walk);

  return conversationId;
}

async function workflowRunAskBot(
  walk: WorkflowTypes.WorkflowWalk,
  node: ContractsTypes.WorkflowBotNode,
  task: string,
): Promise<WorkflowTypes.WorkflowStepDone> {
  const { instanceId, botId } = node;

  if (!instanceId || !botId || walk.deps.botName({ instanceId, botId }) === null) {
    return { status: 'failed', output: null, error: 'Pick a bot for this box.' };
  }

  const conversationId = await workflowRunConversation(walk, node, {
    instanceId,
    botId,
    name: workflowRunChatName(walk.workflow.name, Date.now()),
  });

  const answer = await walk.deps.ask({
    instanceId,
    botId,
    conversationId,
    workflowName: walk.workflow.name,
    task: walk.active.isTest ? `${WORKFLOW_TEST_NOTE}\n\n${task}` : task,
    inputs: workflowRunInputs(walk, node.id),
    requestId: `${walk.active.run.id}:${node.id}:${walk.active.run.rounds[node.id] ?? 0}`,
  });

  return answer.status === 'done' ? { status: 'done', output: answer.text, error: null } : { status: 'failed', output: null, error: answer.reason };
}

async function workflowRunApprove(walk: WorkflowTypes.WorkflowWalk, nodeId: string): Promise<WorkflowTypes.WorkflowStepDone> {
  if (walk.active.isTest) {
    return { status: 'done', output: 'Approved', error: null };
  }

  workflowRunStepOf(walk.active.run, nodeId).status = 'asking';
  walk.active.run.status = 'asking';
  workflowRunPersist(walk);

  const isApproved = await new Promise<boolean>((resolve) => {
    walk.active.answers.set(nodeId, resolve);
  });

  walk.active.answers.delete(nodeId);
  walk.active.run.status = 'running';

  return { status: 'done', output: isApproved ? 'Approved' : 'Rejected', error: null };
}

function workflowRunNotice(walk: WorkflowTypes.WorkflowWalk, text: string): WorkflowTypes.WorkflowStepDone {
  if (!walk.active.isTest) {
    walk.deps.ended.unshift({
      runId: walk.active.run.id,
      workflowName: walk.workflow.name,
      text: text || 'Finished.',
      finishedAt: Date.now(),
    });
    walk.deps.ended.splice(WORKFLOW_ENDED_KEPT);
  }

  return { status: 'done', output: text, error: null };
}

async function workflowRunCondition(
  walk: WorkflowTypes.WorkflowWalk,
  condition: Extract<ContractsTypes.WorkflowNode, { kind: 'condition' }>,
  text: string,
): Promise<WorkflowTypes.WorkflowStepDone> {
  const model = condition.model ?? walk.deps.defaultModel();

  if (!model) {
    throw new Errors.VALIDATION_ERROR({ fields: { model: { message: 'Pick a model for this condition, or set a default model in Settings.' } } });
  }

  const isYes = await walk.deps.decide({
    model,
    rule: condition.rule,
    text,
  });

  return { status: 'done', output: isYes ? 'yes' : 'no', error: null };
}

async function workflowRunNode(walk: WorkflowTypes.WorkflowWalk, node: ContractsTypes.WorkflowNode): Promise<WorkflowTypes.WorkflowStepDone> {
  const text = workflowRunInputs(walk, node.id).map((input) => input.text).join('\n\n');

  return match(node)
    .with({ kind: 'trigger' }, async (): Promise<WorkflowTypes.WorkflowStepDone> => ({ status: 'done', output: walk.active.event, error: null }))
    .with({ kind: 'bot' }, async (bot) => workflowRunAskBot(walk, bot, bot.task))
    .with({ kind: 'condition' }, async (condition) => workflowRunCondition(walk, condition, text))
    .with({ kind: 'approval' }, async (approval) => workflowRunApprove(walk, approval.id))
    .with({ kind: 'end' }, async (end) => {
      if (end.target === 'chat' && !walk.active.isTest) {
        return workflowRunAskBot(walk, end, `The workflow finished. Tell the owner what it produced, in one short message.${end.text ? `\n\n${end.text}` : ''}`);
      }

      return workflowRunNotice(walk, [end.text, text].filter(Boolean).join('\n\n'));
    })
    .exhaustive();
}

function workflowRunNext(walk: WorkflowTypes.WorkflowWalk): ContractsTypes.WorkflowNode | null {
  const { run } = walk.active;
  const forward = workflowRunForward(walk);

  return walk.workflow.nodes.find((node) => workflowRunStepOf(run, node.id).status === 'waiting' && forward
    .filter((edge) => edge.to === node.id)
    .every((edge) => ['done', 'skipped', 'failed'].includes(workflowRunStepOf(run, edge.from).status))) ?? null;
}

function workflowRunGoBack(walk: WorkflowTypes.WorkflowWalk, condition: Extract<ContractsTypes.WorkflowNode, { kind: 'condition' }>): boolean {
  const { run } = walk.active;
  const back = workflowBackEdges(walk.workflow);
  const edge = walk.workflow.edges.find((each) => back.has(each.id) && each.from === condition.id && workflowRunIsLive(run, each));

  if (!edge) {
    return true;
  }

  const rounds = (run.rounds[edge.to] ?? 0) + 1;
  const step = workflowRunStepOf(run, condition.id);

  if (rounds > WORKFLOW_ROUNDS_MAX) {
    Object.assign(step, { status: 'failed', error: `Went back ${WORKFLOW_ROUNDS_MAX} times and the answer was still ${step.output ?? 'no'}.` });
    run.status = 'failed';

    return false;
  }

  const last = workflowRunStepOf(run, edge.to).output;

  run.rounds[edge.to] = rounds;
  run.notes[edge.to] = `Your last answer was checked against "${condition.rule}" and the check said ${step.output ?? 'no'}. Try again.${last ? `\n\nYour last answer:\n${last}` : ''}`;

  for (const nodeId of workflowDownstream(workflowForward(walk.workflow), edge.to)) {
    Object.assign(workflowRunStepOf(run, nodeId), {
      status: 'waiting',
      output: null,
      error: null,
      startedAt: null,
      finishedAt: null,
    });
  }

  return true;
}

async function workflowRunStep(walk: WorkflowTypes.WorkflowWalk, node: ContractsTypes.WorkflowNode): Promise<boolean> {
  const step = workflowRunStepOf(walk.active.run, node.id);
  const incoming = workflowRunForward(walk).filter((edge) => edge.to === node.id);

  if (node.kind !== 'trigger' && !incoming.some((edge) => workflowRunIsLive(walk.active.run, edge))) {
    step.status = 'skipped';

    return true;
  }

  step.status = 'running';
  step.startedAt = Date.now();
  workflowRunPersist(walk);

  const done = await workflowRunNode(walk, node).catch((error: unknown) => ({
    status: 'failed' as const,
    output: null,
    error: errorsReason(error),
  }));

  Object.assign(step, done, { finishedAt: Date.now() });

  if (done.status === 'failed') {
    walk.active.run.status = 'failed';
  } else if (node.kind === 'approval' && done.output === 'Rejected') {
    walk.active.run.status = 'rejected';
  } else if (node.kind === 'condition') {
    return workflowRunGoBack(walk, node);
  }

  return walk.active.run.status === 'running';
}

async function workflowRunFrom(walk: WorkflowTypes.WorkflowWalk): Promise<void> {
  const node = workflowRunNext(walk);

  if (!node || walk.active.isStopped) {
    return;
  }

  const isGoing = await workflowRunStep(walk, node);

  workflowRunPersist(walk);

  if (isGoing) {
    await workflowRunFrom(walk);
  }
}

export async function workflowRunWalk(walk: WorkflowTypes.WorkflowWalk): Promise<void> {
  try {
    await workflowRunFrom(walk);

    if (walk.active.isStopped) {
      walk.active.run.status = 'stopped';
    } else if (walk.active.run.status === 'running') {
      walk.active.run.status = 'done';
    }
  } finally {
    walk.active.run.finishedAt = Date.now();
    workflowRunPersist(walk);
    walk.deps.active.delete(walk.workflow.id);
  }
}
