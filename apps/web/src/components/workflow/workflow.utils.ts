import type { WorkflowSchedulePick } from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

const WORKFLOW_CRON = /^(\d{1,2}) (\d{1,2}) \* \* (\*|1-5)$/u;

export function workflowSchedulePick(schedule: ContractsTypes.RoutineSchedule | null): WorkflowSchedulePick {
  if (schedule === null) {
    return { kind: 'manual', time: '09:00', hours: 1 };
  }

  if (schedule.kind === 'interval' && schedule.minutes % 60 === 0) {
    return { kind: 'hourly', time: '09:00', hours: schedule.minutes / 60 };
  }

  const found = schedule.kind === 'cron' ? WORKFLOW_CRON.exec(schedule.expression.trim()) : null;

  if (!found) {
    return { kind: 'other', time: '09:00', hours: 1 };
  }

  const [, minute = '0', hour = '9', days = '*'] = found;

  return { kind: days === '*' ? 'daily' : 'weekdays', time: `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`, hours: 1 };
}

export function workflowScheduleOf(pick: WorkflowSchedulePick, current: ContractsTypes.RoutineSchedule | null): ContractsTypes.RoutineSchedule | null {
  const [hour = 9, minute = 0] = pick.time.split(':').map(Number);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  if (pick.kind === 'manual') {
    return null;
  }

  if (pick.kind === 'hourly') {
    return { kind: 'interval', minutes: Math.max(1, pick.hours) * 60 };
  }

  if (pick.kind === 'other') {
    return current;
  }

  return { kind: 'cron', expression: `${minute} ${hour} * * ${pick.kind === 'weekdays' ? '1-5' : '*'}`, timezone };
}

export function workflowNewNode(kind: Exclude<ContractsTypes.WorkflowNodeKind, 'trigger'>, place: { x: number; y: number }): ContractsTypes.WorkflowNode {
  const base = { id: crypto.randomUUID().slice(0, 8), ...place };

  if (kind === 'bot') {
    return {
      ...base,
      kind,
      instanceId: null,
      botId: null,
      task: '',
      chat: 'main',
    };
  }

  if (kind === 'condition') {
    return {
      ...base,
      kind,
      rule: '',
      model: null,
    };
  }

  if (kind === 'approval') {
    return { ...base, kind, question: '' };
  }

  return {
    ...base,
    kind,
    target: 'notice',
    instanceId: null,
    botId: null,
    text: '',
  };
}

export function workflowBlank(name: string): ContractsTypes.WorkflowSaveInput {
  return {
    id: null,
    name,
    isEnabled: true,
    nodes: [{
      id: 'trigger',
      kind: 'trigger',
      x: 0,
      y: 0,
      schedule: null,
      on: null,
    }],
    edges: [],
  };
}

export function workflowBots(instances: ContractsTypes.InstanceSummary[]) {
  return instances.filter((instance) => instance.enabled).flatMap((instance) => instance.bots.map((bot) => ({
    key: `${instance.id}/${bot.id}`,
    instanceId: instance.id,
    bot,
    space: instance.label,
  })));
}

export function workflowWhen(at: number, now: number): string {
  const minutes = Math.round(Math.abs(at - now) / 60_000);
  const span = minutes < 60 ? `${Math.max(1, minutes)} min` : `${Math.round(minutes / 60)} h`;

  const text = minutes >= 1440 ? new Date(at).toLocaleString(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) : span;

  return at > now && minutes < 1440 ? `in ${text}` : `${text}${at > now ? '' : ' ago'}`;
}
