import { homeMinutesLeft } from './home.utils';
import type { ProviderLimits } from '@miolo/contracts';

export function homeLimitsLeft(resetsAt: number | null): string {
  if (resetsAt === null) {
    return '';
  }

  const minutes = homeMinutesLeft(resetsAt);

  if (minutes < 60) {
    return `${minutes}m`;
  }

  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }

  return `${Math.floor(minutes / (24 * 60))}d ${Math.floor((minutes % (24 * 60)) / 60)}h`;
}

export function homeLimitsTop(account: ProviderLimits): number {
  return Math.max(0, ...[...account.windows, ...account.models].map((window) => window.usedPercent));
}

export function homeLimitsRows(account: ProviderLimits) {
  return [
    ...account.windows.map((window) => ({
      key: window.label,
      label: window.label === '5h' ? 'Session' : 'Weekly',
      usedPercent: window.usedPercent,
      resetsAt: window.resetsAt,
    })),
    ...account.models.map((model) => ({
      key: `${model.name}/${model.period}`,
      label: model.period === 'weekly' ? `${model.name} weekly` : model.name,
      usedPercent: model.usedPercent,
      resetsAt: model.resetsAt,
    })),
  ];
}

export function homeLimitsOrder(first: ProviderLimits, second: ProviderLimits): number {
  const plan = Number(second.spend === null) - Number(first.spend === null);

  if (plan !== 0) {
    return plan;
  }

  return (second.spend?.cost ?? homeLimitsTop(second)) - (first.spend?.cost ?? homeLimitsTop(first));
}

export function homeLimitsMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}
