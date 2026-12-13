import { isAppError } from '@miolo/errors';
import { WORKFLOW_TOOL_GAP } from './workflow.constants';
import type * as WorkflowTypes from '../../types/workflow.types';
import type { BotTool } from '@miolo/agents';
import type * as ContractsTypes from '@miolo/contracts';
import type { z } from 'zod';

function workflowToolNode(step: WorkflowTypes.WorkflowToolStep, index: number): ContractsTypes.WorkflowNode {
  const place = { id: `step-${index + 1}`, x: (index + 1) * WORKFLOW_TOOL_GAP, y: 0 };

  if (step.kind === 'bot') {
    return {
      ...place,
      kind: 'bot',
      instanceId: step.spaceId,
      botId: step.botId,
      task: step.task,
      chat: step.chat,
    };
  }

  if (step.kind === 'condition') {
    return {
      ...place,
      kind: 'condition',
      rule: step.rule,
      model: null,
    };
  }

  if (step.kind === 'approval') {
    return { ...place, kind: 'approval', question: step.question };
  }

  return {
    ...place,
    kind: 'end',
    target: step.target,
    instanceId: step.spaceId,
    botId: step.botId,
    text: step.text,
  };
}

export function workflowToolTriggerNode(trigger: WorkflowTypes.WorkflowToolTrigger): ContractsTypes.WorkflowNode {
  return {
    id: 'trigger',
    kind: 'trigger',
    x: 0,
    y: 0,
    schedule: trigger.schedule,
    on: trigger.event ? { instanceId: trigger.event.spaceId, kind: trigger.event.kind, words: trigger.event.words } : null,
  };
}

export function workflowToolNodes(trigger: WorkflowTypes.WorkflowToolTrigger, steps: WorkflowTypes.WorkflowToolStep[]) {
  const nodes = [workflowToolTriggerNode(trigger), ...steps.map(workflowToolNode)];

  const edges = nodes.slice(1).map((node, index) => {
    const from = nodes[index];

    return {
      id: `edge-${index + 1}`,
      from: from.id,
      to: node.id,
      branch: from.kind === 'condition' ? 'yes' as const : null,
    };
  });

  return { nodes, edges };
}

function workflowToolStepSay(step: WorkflowTypes.WorkflowToolStep): string {
  if (step.kind === 'bot') {
    return `${step.botId} does "${step.task.slice(0, 80)}"`;
  }

  if (step.kind === 'condition') {
    return `only if "${step.rule.slice(0, 80)}"`;
  }

  if (step.kind === 'approval') {
    return `asks you "${step.question.slice(0, 80)}"`;
  }

  return `ends with a ${step.target === 'notice' ? 'notice' : 'chat message'}`;
}

export function workflowToolSay(trigger: WorkflowTypes.WorkflowToolTrigger, steps: WorkflowTypes.WorkflowToolStep[]): string {
  const when = [
    trigger.event ? `when ${trigger.event.kind} happens in ${trigger.event.spaceId}${trigger.event.words ? ` with "${trigger.event.words}"` : ''}` : null,
    trigger.schedule ? 'on a schedule' : null,
  ].filter(Boolean).join(' and ') || 'only when started by hand';

  return `${when}: ${steps.map(workflowToolStepSay).join(', then ')}`;
}

export function workflowToolTriggerOf(workflow: ContractsTypes.Workflow): WorkflowTypes.WorkflowToolTrigger {
  const kept = workflow.nodes.find((node) => node.kind === 'trigger');

  if (kept?.kind !== 'trigger') {
    return { schedule: null, event: null };
  }

  return { schedule: kept.schedule, event: kept.on ? { spaceId: kept.on.instanceId, kind: kept.on.kind, words: kept.on.words } : null };
}

export function workflowToolSummary(workflow: ContractsTypes.Workflow) {
  return {
    id: workflow.id,
    name: workflow.name,
    isEnabled: workflow.isEnabled,
    trigger: workflowToolTriggerOf(workflow),
    boxes: workflow.nodes.filter((node) => node.kind !== 'trigger').map((node) => {
      if (node.kind === 'bot') {
        return {
          kind: 'bot',
          spaceId: node.instanceId,
          botId: node.botId,
          task: node.task,
          chat: node.chat,
        };
      }

      return node.kind === 'condition' ? { kind: 'condition', rule: node.rule } : { kind: node.kind };
    }),
  };
}

export function workflowToolMake<Input extends z.ZodObject>({ name, description, input, ask, run }: WorkflowTypes.WorkflowToolSpec<Input>): BotTool {
  const { $schema: _dialect, ...parameters } = input.toJSONSchema({ io: 'input' });

  return {
    name,
    description,
    parameters,
    writes: ask !== null,
    isOwn: false,
    ask: (args) => ask?.(input.parse(args)) ?? '',
    run: async (args) => {
      try {
        return run(input.parse(args));
      } catch (error) {
        if (isAppError(error)) {
          return `Refused: ${error.internal}`;
        }

        throw error;
      }
    },
  };
}
