import { ProviderLogo } from '@miolo/ui';
import { useState } from 'react';
import { chatContextLevel } from '../chat/chat.utils';
import { USAGE_DOLLARS, USAGE_NUMBERS, usageCost } from '../usage/usage.utils';
import styles from './home-limits-panel.module.css';
import { homeLimitsLeft, homeLimitsMoney, homeLimitsOrder, homeLimitsRows } from './home-limits.utils';
import type { ProviderLimits } from '@miolo/contracts';

interface HomeLimitsPanelBalanceProps {
  balance: NonNullable<ProviderLimits['balance']>;
  isKeyLimit: boolean;
  remaining: number;
}

function HomeLimitsPanelBalance({ balance, isKeyLimit, remaining }: HomeLimitsPanelBalanceProps) {
  const { currency, limit } = balance;
  const amount = homeLimitsMoney(remaining, currency);
  const fraction = limit && (!isKeyLimit || limit > 0) ? remaining / limit : null;
  const usedPercent = fraction === null ? null : Math.min(100, Math.max(0, 100 * (1 - fraction)));

  return (
    <div className={styles.row}>
      <span className={styles.label}>{isKeyLimit ? 'Key limit' : 'Balance'}</span>
      <span className={styles.value}>{isKeyLimit ? `${amount} left` : amount}</span>
      <span className={styles.left} title={isKeyLimit ? 'Share of this key’s limit used' : undefined}>
        {fraction !== null && !isKeyLimit ? `${Math.round(100 * fraction)}% left` : null}
        {usedPercent !== null && isKeyLimit ? `${Math.round(usedPercent)}%\u00a0used` : null}
      </span>
      {usedPercent !== null && fraction !== null ? (
        <span className={styles.bar}>
          <span
            className={styles.fill}
            data-level={chatContextLevel(1 - fraction)}
            style={{ width: `${usedPercent}%` }}
          />
        </span>
      ) : null}
    </div>
  );
}

interface HomeLimitsPanelProps {
  accounts: ProviderLimits[];
  chosen: ProviderLimits;
}

export function HomeLimitsPanel({ accounts, chosen }: HomeLimitsPanelProps) {
  const [tab, setTab] = useState<'chosen' | 'all'>('chosen');

  const sorted = [...accounts].sort(homeLimitsOrder);
  const shown = tab === 'chosen' ? [chosen] : sorted;

  return (
    <div className={styles.panel}>
      <div
        aria-label="Usage view"
        className={styles.tabs}
        role="tablist"
      >
        {([['chosen', chosen.name], ['all', 'All usage']] as const).map(([id, label]) => (
          <button
            aria-selected={tab === id}
            className={styles.tab}
            key={id}
            role="tab"
            type="button"
            onClick={() => setTab(id)}
          >{label}</button>
        ))}
      </div>
      {shown.map((account) => {
        const { balance } = account;
        const isOpenRouter = account.providerId === 'openrouter';
        const usedMonthly = isOpenRouter ? balance?.usedMonthly ?? null : null;
        const used = usedMonthly ?? balance?.used ?? null;
        const keyUsagePeriod = usedMonthly === null ? ' total' : ' this month';

        return (
          <section className={styles.account} key={account.providerId}>
            <header className={styles.head}>
              <ProviderLogo providerId={account.providerId} size={18} />
              <span className={styles.who}>
                <strong>{account.name}</strong>
                {account.email ? <span className={styles.email}>{account.email}</span> : null}
              </span>
              {account.plan ? <span className={styles.plan}>{account.plan}</span> : null}
              {account.credential === 'api_key' ? <span className={styles.plan}>API key</span> : null}
            </header>
            {account.spend ? (
              <>
                <div className={styles.row}>
                  <span className={styles.label}>Last 30 days</span>
                  <span className={styles.value}>{account.spend.calls === 0 ? USAGE_DOLLARS.format(0) : usageCost(account.spend)}</span>
                  <span className={styles.left} />
                </div>
                <div className={styles.row}>
                  <span className={styles.label}>Tokens</span>
                  <span className={styles.value}>{USAGE_NUMBERS.format(account.spend.tokens)}</span>
                  <span className={styles.left}>{`${USAGE_NUMBERS.format(account.spend.calls)} ${account.spend.calls === 1 ? 'call' : 'calls'}`}</span>
                </div>
              </>
            ) : null}
            {balance && balance.remaining !== null ? (
              <HomeLimitsPanelBalance
                balance={balance}
                isKeyLimit={isOpenRouter}
                remaining={balance.remaining}
              />
            ) : null}
            {balance && used !== null && (isOpenRouter || balance.remaining === null) ? (
              <div className={styles.row}>
                <span className={styles.label}>{isOpenRouter ? 'Key usage' : 'Used on this key'}</span>
                <span className={styles.value} data-key-usage={isOpenRouter || undefined}>{`${homeLimitsMoney(used, balance.currency)}${isOpenRouter ? keyUsagePeriod : ''}`}</span>
                {isOpenRouter ? null : <span className={styles.left}>No limit</span>}
              </div>
            ) : null}
            {homeLimitsRows(account).map((row) => (
              <div className={styles.row} key={row.key}>
                <span className={styles.label}>{row.label}</span>
                <span className={styles.value}>{`${Math.round(row.usedPercent)}%`}</span>
                <span className={styles.left}>{homeLimitsLeft(row.resetsAt)}</span>
                <span className={styles.bar}>
                  <span
                    className={styles.fill}
                    data-level={chatContextLevel(row.usedPercent / 100)}
                    style={{ width: `${Math.min(100, row.usedPercent)}%` }}
                  />
                </span>
              </div>
            ))}
            {account.windows.length === 0 && !account.spend ? <p className={styles.resets}>Plan usage couldn’t be read.</p> : null}
            {account.resets === null ? null : (
              <p className={styles.resets}>{`Limit resets · ${account.resets} available`}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
