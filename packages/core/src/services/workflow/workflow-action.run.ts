import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { workflowRunWalk } from './workflow-run.utils';
import { workflowCheck, workflowCheckReady, workflowDownstream, workflowFind, workflowForward, workflowLastEvent, workflowRunSave, workflowRunsRead } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionRun(
  deps: WorkflowTypes.WorkflowServiceDeps,
  { workflowId, fromNodeId, trigger, saved, event, isLastEvent }: WorkflowTypes.WorkflowStartParams,
): WorkflowTypes.WorkflowStarted {
  if (deps.active.has(workflowId)) {
    throw new Errors.CONFLICT({ internal: 'This workflow is already running.' });
  }

  const workflow = workflowFind(deps, workflowId);

  workflowCheck(workflow);
  workflowCheckReady(workflow);

  if (fromNodeId !== null && !workflow.nodes.some((node) => node.id === fromNodeId)) {
    throw new Errors.NOT_FOUND({ resource: 'box', resourceId: fromNodeId });
  }

  const last = fromNodeId === null ? undefined : saved ?? workflowRunsRead(deps, workflowId).at(0)?.steps;
  const again = fromNodeId === null || !last ? null : workflowDownstream(workflowForward(workflow), fromNodeId);

  const run: ContractsTypes.WorkflowRun = {
    id: randomUUID(),
    workflowId,
    workflowName: workflow.name,
    trigger,
    status: 'running',
    startedAt: Date.now(),
    finishedAt: null,
    steps: workflow.nodes.map((node) => {
      const kept = again && !again.has(node.id) ? last?.find((step) => step.nodeId === node.id && (step.status === 'done' || step.status === 'skipped')) : undefined;

      return kept ? { ...kept } : {
        nodeId: node.id,
        status: 'waiting',
        output: null,
        error: null,
        startedAt: null,
        finishedAt: null,
      };
    }),
    rounds: {},
    notes: {},
    conversations: {},
  };

  const active: WorkflowTypes.WorkflowActive = {
    run,
    isTest: trigger === 'test',
    isStopped: false,
    answers: new Map(),
    event: event ?? (isLastEvent ? workflowLastEvent(deps, workflow) : ''),
  };

  deps.active.set(workflowId, active);
  workflowRunSave(deps, run);

  const walked = workflowRunWalk({
    deps,
    workflow,
    active,
  });

  return { run, walked };
}
