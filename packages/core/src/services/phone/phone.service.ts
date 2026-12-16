import { phoneFile } from '../../types/phone.types';
import { phoneActionPair } from './phone-action.pair';
import { phoneActionPushKey } from './phone-action.push-key';
import { phoneActionPushMute } from './phone-action.push-mute';
import { phoneActionPushSend } from './phone-action.push-send';
import { phoneActionPushSet } from './phone-action.push-set';
import { phoneActionPushTest } from './phone-action.push-test';
import { phoneActionRedeem } from './phone-action.redeem';
import { phoneActionRemove } from './phone-action.remove';
import { phoneActionSetOn } from './phone-action.set-on';
import { phoneQueryDevice } from './phone-query.device';
import { phoneQueryStatus } from './phone-query.status';
import { PHONE_FILE } from './phone.constants';
import { phoneAddress, phoneHash, phoneRead } from './phone.utils';
import type * as PhoneTypes from '../../types/phone.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makePhoneService(deps: PhoneTypes.PhoneServiceDeps) {
  const read = phoneRead(deps.dataDir);

  const state: PhoneTypes.PhoneState = {
    file: read ?? phoneFile.parse({}),
    isServed: false,
    dnsName: null,
    problem: read ? null : `Miolo could not read its list of phones (kept as ${PHONE_FILE}.unreadable). Connect your phones again.`,
    problemLink: null,
    codes: new Map(),
    pushTestAfter: new Map(),
  };

  const context: PhoneTypes.PhoneContext = { deps, state };

  return {
    actions: {
      setOn: async (input: ContractsTypes.PhoneOnInput) => {
        await phoneActionSetOn(context, input);

        return phoneQueryStatus(state);
      },
      follow: async () => {
        if (!state.file.isOn || state.isServed) {
          return;
        }

        await phoneQueryStatus(state);
        await phoneActionSetOn(context, { isOn: true });
      },
      pair: async () => {
        await phoneQueryStatus(state);

        return phoneActionPair(state);
      },
      redeem: (input: PhoneTypes.PhoneRedeem) => phoneActionRedeem(context, input),
      pushSet: (input: PhoneTypes.PhoneDeviceKey & ContractsTypes.PhonePushInput) => phoneActionPushSet(context, input),
      pushMute: (input: PhoneTypes.PhoneDeviceKey & ContractsTypes.PhonePushMute) => phoneActionPushMute(context, input),
      pushTest: (target: PhoneTypes.PhonePushTestTarget) => phoneActionPushTest(context, target),
      pushSend: async (notice: PhoneTypes.PhonePushNotice) => phoneActionPushSend(context, notice),
      remove: async (target: ContractsTypes.PhoneDeviceTarget) => {
        phoneActionRemove(context, target);

        return phoneQueryStatus(state);
      },
    },
    queries: {
      status: async () => phoneQueryStatus(state),
      isDevice: (key: string) => phoneQueryDevice(context, { key }),
      push: (key: string | null): ContractsTypes.PhonePushState => {
        const keyHash = key === null ? null : phoneHash(key);

        const device = state.file.devices.find((each) => each.keyHash === keyHash);

        return {
          publicKey: phoneActionPushKey(context),
          isOn: device?.push !== null && device !== undefined,
          muted: device?.muted ?? [],
        };
      },
      origin: () => (state.file.isOn && state.dnsName && state.file.httpsPort ? phoneAddress(state.dnsName, state.file.httpsPort) : null),
    },
  };
}

export type PhoneService = ReturnType<typeof makePhoneService>;
