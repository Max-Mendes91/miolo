import { CredentialSynchronizationError } from '@earendil-works/pi-coding-agent';
import { Errors } from '@miolo/errors';
import { providerAbort, providerSweep } from './provider.utils';
import type * as ProviderTypes from '../../types/provider.types';

export async function providerActionDisconnect(deps: ProviderTypes.ProviderServiceDeps, { providerId }: ProviderTypes.ProviderTargetParams): Promise<void> {
  providerSweep(deps);

  for (const session of deps.sessions.values()) {
    if (session.providerId === providerId) {
      providerAbort(session);
    }
  }

  try {
    await deps.models.runtime.logout(providerId);
  } catch (error) {
    if (!(error instanceof CredentialSynchronizationError)) {
      throw new Errors.INTERNAL_ERROR({ internal: 'Provider sign-out failed', cause: error });
    }
  }

  deps.limits.delete(providerId);
}
