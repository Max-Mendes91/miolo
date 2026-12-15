import { Button, Skeleton } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { SettingsPhoneTest } from './settings-phone-test';
import phoneStyles from './settings-phone.module.css';
import type { PhonePair, PhoneStatus } from '@miolo/contracts';

const SETTINGS_PHONE_POLL_MS = 2000;

export function SettingsPhone() {
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [pair, setPair] = useState<PhonePair | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const load = async () => {
    await rpc.phone.status().then(setStatus, () => setFailure('Miolo could not ask Tailscale.'));
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!pair) {
      return undefined;
    }

    const known = status?.devices.length ?? 0;

    const tick = async () => {
      const next = await rpc.phone.status();

      setStatus(next);

      if (next.devices.length > known || Date.now() > pair.expiresAt) {
        setPair(null);
      }
    };

    const timer = setInterval(() => void tick(), SETTINGS_PHONE_POLL_MS);

    return () => clearInterval(timer);
  }, [pair, status?.devices.length]);

  const connect = async () => {
    setIsBusy(true);
    setFailure(null);

    try {
      const next = status?.isOn ? status : await rpc.phone.setOn({ isOn: true });

      setStatus(next);

      if (next.isOn) {
        setPair(await rpc.phone.pair());
      }
    } catch {
      setFailure('Miolo could not make a pairing code.');
    } finally {
      setIsBusy(false);
    }
  };

  const turnOff = async () => {
    setPair(null);
    setStatus(await rpc.phone.setOn({ isOn: false }));
  };

  if (!status) {
    return failure ? <p className={styles.error}>{failure}</p> : (
      <Skeleton
        label="Asking Tailscale"
        lines={3}
      />
    );
  }

  if (status.tailscale !== 'ready') {
    return (
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            {status.tailscale === 'missing' ? 'Install Tailscale on this computer' : 'Open Tailscale and sign in'}
            <span>
              Miolo reaches your phone through Tailscale, a free private network between your own devices. Nothing goes through anyone else&apos;s server.
            </span>
          </span>
          {status.tailscale === 'missing' ? (
            <a
              className={phoneStyles.link}
              href="https://tailscale.com/download"
              rel="noreferrer"
              target="_blank"
            >Get Tailscale</a>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void load()}
          >Check again</Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Connect a phone
            <span>{status.address ? `Your phones open Miolo at ${status.address}, at home and away.` : 'Open Miolo on your phone, at home and away, through Tailscale.'}</span>
          </span>
          <Button
            loading={isBusy}
            size="sm"
            onClick={() => void connect()}
          >Connect a phone</Button>
        </div>
        {status.isOn ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              Phone access
              <span>Turning it off stops every phone at once. Connected phones come back when you turn it on again.</span>
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void turnOff()}
            >Turn off</Button>
          </div>
        ) : null}
      </div>
      {status.problem ?? failure ? <p className={styles.error}>{status.problem ?? failure}</p> : null}
      {status.problemLink ? (
        <a
          className={phoneStyles.link}
          href={status.problemLink}
          rel="noreferrer"
          target="_blank"
        >Turn on HTTPS in Tailscale</a>
      ) : null}
      {pair ? (
        <div className={phoneStyles.pair}>
          <img
            alt="Pairing code"
            className={phoneStyles.qr}
            src={`data:image/svg+xml;utf8,${encodeURIComponent(pair.svg)}`}
          />
          <ol className={phoneStyles.steps}>
            <li>Install Tailscale on the phone and sign in with the same account as this computer.</li>
            <li>Point the phone&apos;s camera at this code and open the link.</li>
            <li>In the browser&apos;s share menu, choose Add to Home Screen.</li>
          </ol>
        </div>
      ) : null}
      {status.devices.length > 0 ? (
        <div className={styles.rows}>
          {status.devices.map((device) => (
            <div className={`${styles.rowItem} ${phoneStyles.device}`} key={device.deviceId}>
              <span className={styles.rowText}>
                {device.name}
                <span>{`Connected ${new Date(device.pairedAt).toLocaleDateString()} · last seen ${new Date(device.lastSeenAt).toLocaleDateString()}`}</span>
                {!device.pushEnabled ? <span>Enable notifications in Settings on this phone.</span> : null}
              </span>
              <SettingsPhoneTest
                disabled={!status.isOn}
                onSend={async () => {
                  const result = await rpc.phone.pushTestDevice({ deviceId: device.deviceId });

                  void rpc.phone.status().then(setStatus, () => undefined);

                  return result;
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void rpc.phone.remove({ deviceId: device.deviceId }).then(setStatus)}
              >Remove</Button>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
