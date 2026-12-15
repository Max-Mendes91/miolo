import { PHONE_PUSH_TTL_S } from './phone.constants';
import { phonePushClearGone, phonePushDeliver } from './phone.utils';
import type { PhoneContext, PhonePushNotice } from '../../types/phone.types';

export async function phoneActionPushSend(context: PhoneContext, notice: PhonePushNotice): Promise<void> {
  const { state } = context;
  const { vapid } = state.file;

  if (!state.file.isOn || !vapid) {
    return;
  }

  const payload = JSON.stringify(notice);

  const gone = await Promise.all(state.file.devices.map(async (device) => {
    if (!device.push || (notice.bot !== null && device.muted.includes(notice.bot))) {
      return null;
    }

    return await phonePushDeliver(context, {
      subscription: device.push,
      payload,
      ttl: PHONE_PUSH_TTL_S,
    }) === 'gone' ? device : null;
  }));

  phonePushClearGone(context, { devices: gone.filter((device) => device !== null) });
}
