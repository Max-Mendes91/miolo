import { z } from 'zod';
import { routineSchedule } from './routine.types';

export const WORKFLOW_BOX_KINDS = ['trigger', 'bot', 'condition', 'approval', 'end'] as const;

export const WORKFLOW_RUNS_KEPT = 20;

const workflowPlace = {
  id: z.string().min(1).max(64),
  x: z.number().min(-100_000).max(100_000),
  y: z.number().min(-100_000).max(100_000),
};

const workflowModel = z.object({ provider: z.string().min(1), id: z.string().min(1) });

export const workflowOn = z.object({
  instanceId: z.string(),
  kind: z.string().max(64),
  words: z.string().max(200).default(''),
});

export const workflowNode = z.discriminatedUnion('kind', [
  z.object({
    ...workflowPlace,
    kind: z.literal('trigger'),
    schedule: routineSchedule.nullable(),
    on: workflowOn.nullable().default(null),
  }),
  z.object({
    ...workflowPlace,
    kind: z.literal('bot'),
    instanceId: z.string().nullable(),
    botId: z.string().nullable(),
    task: z.string().max(8_000),
    chat: z.enum(['main', 'new']).default('main'),
  }),
  z.object({
    ...workflowPlace,
    kind: z.literal('condition'),
    rule: z.string().max(2_000),
    model: workflowModel.nullable(),
  }),
  z.object({
    ...workflowPlace,
    kind: z.literal('approval'),
    question: z.string().max(1_000),
  }),
  z.object({
    ...workflowPlace,
    kind: z.literal('end'),
    target: z.enum(['notice', 'chat']),
    instanceId: z.string().nullable(),
    botId: z.string().nullable(),
    text: z.string().max(2_000),
  }),
]);

export const workflowEdge = z.object({
  id: z.string().min(1).max(64),
  from: z.string().min(1).max(64),
  to: z.string().min(1).max(64),
  branch: z.enum(['yes', 'no']).nullable(),
});

export const workflowFields = z.object({
  name: z.string().trim().min(1).max(80),
  isEnabled: z.boolean(),
  nodes: z.array(workflowNode).max(60),
  edges: z.array(workflowEdge).max(120),
});

export const WORKFLOW_BOX_STATES = ['waiting', 'running', 'asking', 'done', 'failed', 'skipped'] as const;

export const workflowStep = z.object({
  nodeId: z.string(),
  status: z.enum(WORKFLOW_BOX_STATES),
  output: z.string().nullable(),
  error: z.string().nullable(),
  startedAt: z.number().nullable(),
  finishedAt: z.number().nullable(),
});

export const WORKFLOW_TESTS_MAX = 20;

export const workflowTest = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  fromNodeId: z.string().min(1).max(64),
  rule: z.string().trim().min(1).max(2_000),
  saved: z.array(workflowStep),
  lastResult: z.object({
    status: z.enum(['passed', 'failed']),
    reason: z.string(),
    runId: z.uuid(),
    at: z.number(),
  }).nullable(),
});

export const workflow = workflowFields.extend({
  id: z.uuid(),
  tests: z.array(workflowTest).max(WORKFLOW_TESTS_MAX).catch([]),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export const workflowTestSaveInput = z.object({
  workflowId: z.uuid(),
  runId: z.uuid(),
  fromNodeId: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  rule: z.string().trim().min(1).max(2_000),
});

export const workflowTestTarget = z.object({ workflowId: z.uuid(), testId: z.uuid() });

export const WORKFLOW_ROUNDS_MAX = 3;

export const workflowSaveInput = workflowFields.extend({ id: z.uuid().nullable() });

export const workflowTarget = z.object({ workflowId: z.uuid() });

export const workflowRunInput = workflowTarget.extend({
  fromNodeId: z.string().min(1).max(64).nullable(),
  isLastEvent: z.boolean().default(false),
});

export const workflowAnswerInput = z.object({
  runId: z.uuid(),
  nodeId: z.string().min(1).max(64),
  approve: z.boolean(),
});

export const WORKFLOW_RUN_STATES = ['running', 'asking', 'done', 'failed', 'rejected', 'stopped', 'interrupted'] as const;

export const workflowRun = z.object({
  id: z.uuid(),
  workflowId: z.uuid(),
  workflowName: z.string(),
  trigger: z.enum(['schedule', 'manual', 'test', 'event']),
  status: z.enum(WORKFLOW_RUN_STATES),
  startedAt: z.number(),
  finishedAt: z.number().nullable(),
  steps: z.array(workflowStep),
  rounds: z.record(z.string(), z.number().int()).catch({}),
  notes: z.record(z.string(), z.string()).catch({}),
  conversations: z.record(z.string(), z.number().int()).catch({}),
});

export const workflowRunList = z.array(workflowRun);

export const workflowSummary = workflow.extend({
  nextRunAt: z.number().nullable(),
  lastRun: workflowRun.pick({
    id: true,
    status: true,
    startedAt: true,
    finishedAt: true,
  }).nullable(),
});

export const workflowList = z.array(workflowSummary);

export const workflowState = z.object({
  asking: z.array(z.object({
    runId: z.uuid(),
    workflowId: z.uuid(),
    workflowName: z.string(),
    nodeId: z.string(),
    question: z.string(),
  })),
  ended: z.array(z.object({
    runId: z.uuid(),
    workflowName: z.string(),
    text: z.string(),
    finishedAt: z.number(),
  })),
});

export const workflowEventSources = z.array(z.object({
  instanceId: z.string(),
  label: z.string(),
  icon: z.string(),
  kinds: z.array(z.object({
    id: z.string(),
    label: z.string(),
    description: z.string(),
  })),
}));

export const workflowChangeResult = z.void();

export type WorkflowNode = z.infer<typeof workflowNode>;
export type WorkflowNodeKind = WorkflowNode['kind'];
export type WorkflowBotNode = Extract<WorkflowNode, { kind: 'bot' | 'end' }>;
export type WorkflowEdge = z.infer<typeof workflowEdge>;
export type WorkflowOn = z.infer<typeof workflowOn>;
export type WorkflowEventSources = z.infer<typeof workflowEventSources>;
export type Workflow = z.infer<typeof workflow>;
export type WorkflowSaveInput = z.infer<typeof workflowSaveInput>;
export type WorkflowTarget = z.infer<typeof workflowTarget>;
export type WorkflowRunInput = z.infer<typeof workflowRunInput>;
export type WorkflowAnswerInput = z.infer<typeof workflowAnswerInput>;
export type WorkflowStep = z.infer<typeof workflowStep>;
export type WorkflowRun = z.infer<typeof workflowRun>;
export type WorkflowSummary = z.infer<typeof workflowSummary>;
export type WorkflowState = z.infer<typeof workflowState>;
export type WorkflowTest = z.infer<typeof workflowTest>;
export type WorkflowTestSaveInput = z.infer<typeof workflowTestSaveInput>;
export type WorkflowTestTarget = z.infer<typeof workflowTestTarget>;
