import { Button } from '@miolo/ui';
import { useState } from 'react';
import styles from './settings-phone.module.css';
import type { PhonePushTestResult } from '@miolo/contracts';

const testMessage = {
  accepted: 'Test sent. Check the phone for it.',
  'not-enabled': 'Turn on notifications on that phone, then try again.',
  'rate-limited': 'Wait a few seconds before sending another test.',
  failed: 'The test could not be sent. Try again.',
} satisfies Record<PhonePushTestResult, string>;

interface SettingsPhoneTestProps {
  disabled: boolean;
  onSend: () => Promise<PhonePushTestResult>;
}

export function SettingsPhoneTest({ disabled, onSend }: SettingsPhoneTestProps) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<PhonePushTestResult | null>(null);

  const send = async () => {
    setPending(true);
    setResult(null);

    try {
      setResult(await onSend());
    } catch {
      setResult('failed');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.test}>
      <Button
        disabled={disabled}
        loading={pending}
        size="sm"
        type="button"
        variant="secondary"
        onClick={() => void send()}
      >Send test notification</Button>
      <output className={styles.testStatus}>{result ? testMessage[result] : null}</output>
    </div>
  );
}
