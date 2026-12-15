import { useEffect, useState } from 'react';
import { pushCanAsk, pushIsInstalled, pushTurnOff, pushTurnOn } from '../../services/push/push.utils';
import { rpc } from '../../services/rpc/rpc.client';
import { SettingsPhoneTest } from '../settings/settings-phone-test';
import sheet from './mobile-bot-sheet.module.css';
import styles from './mobile-home.module.css';
import { MobileLinePill } from './mobile-line';

export function MobileSettings() {
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [changing, setChanging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const canAsk = pushCanAsk();
  const isInstalled = pushIsInstalled();

  useEffect(() => {
    void rpc.phone.push().then((state) => setIsOn(state.isOn), () => setIsOn(false));
    void rpc.system.info().then((info) => setVersion(info.version), () => undefined);
  }, []);

  const turn = async (on: boolean) => {
    setChanging(true);
    setProblem(null);
    setIsOn(on);

    try {
      const refused = on ? await pushTurnOn() : (await pushTurnOff(), null);

      if (refused) {
        setIsOn(false);
        setProblem(refused);
      }
    } catch (error) {
      setIsOn(!on);
      setProblem(`Notifications could not be changed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setChanging(false);
    }
  };

  const note = [
    { when: !canAsk && !isInstalled, text: 'On an iPhone, add Miolo to the Home Screen first (Share › Add to Home Screen), then open it from there.' },
    { when: !canAsk, text: 'This browser cannot show notifications.' },
  ].find((choice) => choice.when)?.text ?? 'When a bot asks you something, finishes a long job, or a space needs you.';

  return (
    <div className={styles.home}>
      <header className={styles.top}>
        <h1>Settings</h1>
        <MobileLinePill />
      </header>
      <h2 className={styles.section}><span>This phone</span></h2>
      <div className={sheet.list}>
        <label className={sheet.row}>
          <span className={sheet.text}>
            <span className={sheet.name}>Notifications</span>
            <span className={sheet.note}>{note}</span>
          </span>
          <input
            aria-checked={isOn === true}
            aria-label="Notifications on this phone"
            checked={isOn === true}
            className={sheet.switch}
            disabled={!canAsk || isOn === null || changing}
            role="switch"
            type="checkbox"
            onChange={(event) => void turn(event.target.checked)}
          />
        </label>
        {canAsk ? (
          <div className={sheet.row}>
            <SettingsPhoneTest
              disabled={isOn !== true || changing}
              onSend={async () => {
                if (Notification.permission !== 'granted') {
                  return 'not-enabled';
                }

                const result = await rpc.phone.pushTest();

                if (result === 'not-enabled') {
                  setIsOn(false);
                }

                return result;
              }}
            />
          </div>
        ) : null}
      </div>
      {problem ? <p className={sheet.failure}>{problem}</p> : null}
      <p className={sheet.more}>Everything else is changed on the computer, in Settings.{version ? ` Miolo ${version}.` : ''}</p>
    </div>
  );
}
