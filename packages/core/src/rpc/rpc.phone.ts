import { Errors } from '@miolo/errors';
import { authedRouter, windowRouter } from './rpc.procedures';
import { rpcDevice } from './rpc.utils';

export const phone = {
  status: windowRouter.phone.status.handler(async ({ context }) => context.phone.queries.status()),
  setOn: windowRouter.phone.setOn.handler(async ({ context, input }) => context.phone.actions.setOn(input)),
  pair: windowRouter.phone.pair.handler(async ({ context }) => context.phone.actions.pair()),
  remove: windowRouter.phone.remove.handler(async ({ context, input }) => context.phone.actions.remove(input)),
  push: authedRouter.phone.push.handler(({ context }) => context.phone.queries.push(rpcDevice(context.reqHeaders ?? new Headers()))),
  pushTest: authedRouter.phone.pushTest.handler(({ context }) => {
    const key = rpcDevice(context.reqHeaders ?? new Headers());

    if (!key) {
      throw new Errors.UNAUTHORIZED();
    }

    return context.phone.actions.pushTest({ via: 'phone', key });
  }),
  pushTestDevice: windowRouter.phone.pushTestDevice.handler(({ context, input }) => context.phone.actions.pushTest({ via: 'desktop', ...input })),
  pushMute: authedRouter.phone.pushMute.handler(({ context, input }) => {
    const key = rpcDevice(context.reqHeaders ?? new Headers());

    if (!key) {
      throw new Errors.CONFLICT({ internal: 'Notifications are changed from a connected phone.' });
    }

    return context.phone.actions.pushMute({ key, ...input });
  }),
  pushSet: authedRouter.phone.pushSet.handler(({ context, input }) => {
    const key = rpcDevice(context.reqHeaders ?? new Headers());

    if (!key) {
      throw new Errors.CONFLICT({ internal: 'Notifications are turned on from a connected phone.' });
    }

    return context.phone.actions.pushSet({ key, ...input });
  }),
};
