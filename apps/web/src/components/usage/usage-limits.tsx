import { ProviderLogo } from '@miolo/ui';
import { useProviderLimits } from '../../hooks/use-provider-limits';
import { homeLimitReset } from '../home/home.utils';
import styles from './usage.module.css';

export function UsageLimits() {
  const limits = useProviderLimits().filter((account) => account.windows.length > 0);

  return (
    <section className={styles.limits}>
      <h3>Plan limits</h3>
      <p>These limits are shared across activity on each account.</p>
      {limits.length === 0 ? <p>No plan limits available.</p> : null}
      {limits.map((account) => (
        <div className={styles.account} key={account.providerId}>
          <h4><ProviderLogo providerId={account.providerId} size={16} />{account.name}</h4>
          {account.windows.map((window) => {
            const label = window.label === '5h' ? '5 hours' : 'Week';
            const percent = Math.round(window.usedPercent);

            return (
              <div className={styles.limit} key={window.label}>
                <span>{label}</span>
                <meter
                  aria-label={`${account.name} ${label}`}
                  max={100}
                  min={0}
                  value={percent}
                />
                <span>{percent}%</span>
                <small>{homeLimitReset(window.resetsAt)}</small>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
