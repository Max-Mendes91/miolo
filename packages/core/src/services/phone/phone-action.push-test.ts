import { PHONE_TEST_COOLDOWN_MS, PHONE_TEST_TIMEOUT_MS, PHONE_TEST_TTL_S } from './phone.constants';
import { phoneHash, phonePushClearGone, phonePushDeliver } from './phone.utils';
import type { PhoneContext, PhonePushNotice, PhonePushTestTarget } from '../../types/phone.types';
import type { PhonePushTestResult } from '@miolo/contracts';

export async function phoneActionPushTest(context: PhoneContext, target: PhonePushTestTarget): Promise<PhonePushTestResult> {
  const { state } = context;
  const { vapid } = state.file;
  const keyHash = target.via === 'phone' ? phoneHash(target.key) : null;
  const device = state.file.devices.find((each) => target.via === 'desktop' ? each.deviceId === target.deviceId : each.keyHash === keyHash);

  if (!state.file.isOn || !vapid || !device?.push) {
    return 'not-enabled';
  }

  const now = Date.now();

  for (const [id, after] of state.pushTestAfter) {
    if (after <= now) {
      state.pushTestAfter.delete(id);
    }
  }

  if (state.pushTestAfter.has(device.deviceId)) {
    return 'rate-limited';
  }

  state.pushTestAfter.set(device.deviceId, Infinity);

  try {
    const notice: PhonePushNotice = {
      title: 'Miolo test notification',
      body: 'Notifications are working on this phone.',
      url: '/?mobile',
      tag: 'miolo-push-test',
      bot: null,
    };

    const result = await phonePushDeliver(context, {
      subscription: device.push,
      payload: JSON.stringify(notice),
      ttl: PHONE_TEST_TTL_S,
      timeout: PHONE_TEST_TIMEOUT_MS,
    });

    if (result === 'gone') {
      phonePushClearGone(context, { devices: [device] });

      return 'not-enabled';
    }

    return result;
  } finally {
    state.pushTestAfter.set(device.deviceId, Date.now() + PHONE_TEST_COOLDOWN_MS);
  }
}
