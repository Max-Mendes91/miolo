import type { UsageMeasure, UsageSource } from '@miolo/contracts';

export const USAGE_NUMBERS = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 2 });
export const USAGE_DOLLARS = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
export const USAGE_DATE = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export const USAGE_TIME = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const USAGE_SOURCES = {
  chat: 'Chat',
  routine: 'Routine',
  workflow: 'Workflow',
  subagent: 'Subagent',
  memory: 'Memory review',
  skill: 'Learned skill',
  search: 'Model web search',
  fetch: 'Model web read',
  other: 'Unattributed',
} satisfies Record<UsageSource, string>;

export function usageCost(usage: Pick<UsageMeasure, 'cost' | 'calls' | 'priced'>): string {
  if (!usage.priced) {
    return 'Unavailable';
  }

  return `${usage.priced < usage.calls ? '≥' : ''}${USAGE_DOLLARS.format(usage.cost)}`;
}
