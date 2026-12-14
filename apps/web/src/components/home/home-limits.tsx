import { Popover, PopoverContent, PopoverTrigger, ProviderLogo } from '@miolo/ui';
import { useProviderLimits } from '../../hooks/use-provider-limits';
import { chatContextLevel } from '../chat/chat.utils';
import { HomeLimitsPanel } from './home-limits-panel';
import styles from './home-limits.module.css';
import { homeLimitsOrder, homeLimitsTop } from './home-limits.utils';

const HOME_LIMIT_RADII = { '5h': 13, week: 9 } as const;

export function HomeLimits() {
  const limits = [...useProviderLimits()].sort(homeLimitsOrder);

  return limits.map((account) => {
    const top = homeLimitsTop(account);
    const isRinged = account.windows.length > 0;

    return (
      <Popover key={account.providerId}>
        <PopoverTrigger asChild>
          <button
            aria-label={isRinged
              ? `${account.name} plan: ${account.windows.map((window) => `${window.label} ${Math.round(window.usedPercent)} %`).join(', ')}`
              : `${account.name} usage`}
            className={styles.limit}
            data-level={isRinged ? chatContextLevel(top / 100) : undefined}
            type="button"
          >
            <svg
              aria-hidden="true"
              className={styles.ring}
              height="30"
              viewBox="0 0 30 30"
              width="30"
            >
              {account.windows.map((window) => {
                const radius = HOME_LIMIT_RADII[window.label];
                const length = 2 * Math.PI * radius;

                return (
                  <g key={window.label}>
                    <circle
                      className={styles.track}
                      cx="15"
                      cy="15"
                      fill="none"
                      r={radius}
                      strokeWidth="2"
                    />
                    <circle
                      className={styles.fill}
                      cx="15"
                      cy="15"
                      fill="none"
                      r={radius}
                      strokeDasharray={length}
                      strokeDashoffset={length * (1 - Math.min(100, window.usedPercent) / 100)}
                      strokeWidth="2"
                      transform="rotate(-90 15 15)"
                    />
                  </g>
                );
              })}
            </svg>
            <ProviderLogo providerId={account.providerId} size={isRinged ? 12 : 16} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={`${account.name} usage`}
          side="top"
        >
          <HomeLimitsPanel
            accounts={limits}
            chosen={account}
          />
        </PopoverContent>
      </Popover>
    );
  });
}
