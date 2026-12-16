import { phoneTailscaleStatus } from '../../types/phone.types';
import { phoneAddress, phoneCli, phoneParse, phoneRun } from './phone.utils';
import type { PhoneState } from '../../types/phone.types';
import type { PhoneStatus } from '@miolo/contracts';

export async function phoneQueryStatus(state: PhoneState): Promise<PhoneStatus> {
  const cli = phoneCli();
  const run = cli ? await phoneRun(cli, ['status', '--json']) : null;
  const parsed = run?.isOk ? phoneParse(phoneTailscaleStatus, run.out) : null;

  state.dnsName = parsed?.Self?.DNSName ?? state.dnsName;

  const tailscale = (() => {
    if (!cli) {
      return 'missing';
    }

    if (parsed?.BackendState === 'Running') {
      return 'ready';
    }

    return parsed?.BackendState === 'NeedsLogin' ? 'signed-out' : 'stopped';
  })();

  return {
    tailscale,
    isOn: state.file.isOn,
    address: state.file.isOn && state.dnsName && state.file.httpsPort ? phoneAddress(state.dnsName, state.file.httpsPort) : null,
    problem: state.problem,
    problemLink: state.problemLink,
    devices: state.file.devices.map(({ deviceId, name, pairedAt, lastSeenAt, push }) => ({
      deviceId,
      name,
      pairedAt,
      lastSeenAt,
      pushEnabled: push !== null,
    })),
  };
}
