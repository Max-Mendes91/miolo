import { routineSchedule, workflow, workflowRunList } from '@miolo/contracts';
import { z } from 'zod';
import type { BotWorkflowAnswer, BotWorkflowAskParams } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';

export const workflowStored = z.object({ workflows: z.array(workflow) }).catch({ workflows: [] });

export const workflowRunsStored = workflowRunList.catch([]);

export interface WorkflowDecideParams {
  model: { provider: string; id: string };
  rule: string;
  text: string;
}

export interface WorkflowNewConversationParams {
  instanceId: string;
  botId: string;
  name: string;
}

export interface WorkflowServiceParams {
  dataDir: string;
  ask: (params: BotWorkflowAskParams) => Promise<BotWorkflowAnswer>;
  newConversation: (params: WorkflowNewConversationParams) => Promise<number>;
  botName: (target: ContractsTypes.BotTarget) => string | null;
  decide: (params: WorkflowDecideParams) => Promise<boolean>;
  defaultModel: () => WorkflowDecideParams['model'] | null;
  nextRunAt: (schedule: ContractsTypes.RoutineSchedule, after: number) => number;
}

export interface WorkflowActive {
  run: ContractsTypes.WorkflowRun;
  isTest: boolean;
  isStopped: boolean;
  answers: Map<string, (approve: boolean) => void>;
  event: string;
}

export interface WorkflowServiceDeps extends WorkflowServiceParams {
  active: Map<string, WorkflowActive>;
  timers: Map<string, ReturnType<typeof setTimeout>>;
  nextRuns: Map<string, number>;
  ended: ContractsTypes.WorkflowState['ended'];
}

export interface WorkflowWalk {
  deps: WorkflowServiceDeps;
  workflow: ContractsTypes.Workflow;
  active: WorkflowActive;
}

export type WorkflowStepDone = Pick<ContractsTypes.WorkflowStep, 'status' | 'output' | 'error'>;

export interface WorkflowStartParams extends Omit<ContractsTypes.WorkflowRunInput, 'isLastEvent'> {
  isLastEvent?: boolean;
  trigger: ContractsTypes.WorkflowRun['trigger'];
  saved?: ContractsTypes.WorkflowStep[];
  event?: string;
}

export type WorkflowTestResult = NonNullable<ContractsTypes.WorkflowTest['lastResult']>;

export interface WorkflowStarted {
  run: ContractsTypes.WorkflowRun;
  walked: Promise<void>;
}

export interface WorkflowInput {
  name: string;
  text: string;
}

const workflowToolBot = {
  spaceId: z.string().min(1).describe('The space of the bot, from bot_list; "~" for a bot without a space'),
  botId: z.string().min(1).describe('The bot, from bot_list'),
};

const workflowToolStep = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('bot'),
    ...workflowToolBot,
    task: z.string().trim().min(1).max(8_000).describe('What the bot does; it also gets what happened before it'),
    chat: z.enum(['main', 'new']).default('main').describe('main: the bot\'s Main chat; new: a new conversation each run, named after the workflow'),
  }),
  z.object({ kind: z.literal('condition'), rule: z.string().trim().min(1).max(2_000).describe('Go on only when this is true of what happened so far') }),
  z.object({ kind: z.literal('approval'), question: z.string().trim().min(1).max(1_000).describe('Asks the owner before going on') }),
  z.object({
    kind: z.literal('end'),
    target: z.enum(['notice', 'chat']).describe('notice: a notice to the owner; chat: a message in a bot\'s chat'),
    spaceId: z.string().min(1).nullable().default(null),
    botId: z.string().min(1).nullable().default(null),
    text: z.string().trim().min(1).max(2_000),
  }),
]);

const workflowToolTrigger = z.object({
  schedule: routineSchedule.nullable().default(null).describe('When it runs on its own, like a routine; null for none'),
  event: z.object({
    spaceId: z.string().min(1),
    kind: z.string().min(1).max(64).describe('An event kind of that space, from workflow_list'),
    words: z.string().max(200).default('').describe('Only events whose text has these words'),
  }).nullable().default(null).describe('A space event that starts it; null for none'),
});

export const workflowToolCreateInput = z.object({
  name: z.string().trim().min(1).max(80),
  trigger: workflowToolTrigger,
  steps: z.array(workflowToolStep).min(1).max(20).describe('The boxes in order; each runs after the one before'),
});

export const workflowToolUpdateInput = z.object({
  workflowId: z.uuid(),
  name: z.string().trim().min(1).max(80).optional(),
  isEnabled: z.boolean().optional().describe('false pauses it, true turns it back on'),
  trigger: workflowToolTrigger.optional(),
  steps: z.array(workflowToolStep).min(1).max(20).optional().describe('Replaces every box after the trigger'),
});

export const workflowToolListInput = z.object({});

export type WorkflowToolStep = z.infer<typeof workflowToolStep>;
export type WorkflowToolTrigger = z.infer<typeof workflowToolTrigger>;

export interface WorkflowToolsParams {
  sources: () => ContractsTypes.WorkflowEventSources;
}

export type WorkflowToolAsk<Input> = ((parsed: Input) => string) | null;

export type WorkflowToolRun<Input> = (parsed: Input) => string;

export interface WorkflowToolSpec<Input extends z.ZodObject> {
  name: string;
  description: string;
  input: Input;
  ask: WorkflowToolAsk<z.infer<Input>>;
  run: WorkflowToolRun<z.infer<Input>>;
}
