import { Errors } from '@miolo/errors';
import { instanceFileOfPath } from '../services/instance/instance.utils';
import { systemOpenPath, systemOpenUrl, systemShowFile } from '../services/system/system.utils';
import { authedRouter } from './rpc.procedures';

export const system = {
  openUrl: authedRouter.system.openUrl.handler(({ input }) => {
    systemOpenUrl(input.url);
  }),
  openFile: authedRouter.system.openFile.handler(({ context, input }) => {
    const path = instanceFileOfPath(context.instances.queries.running(), new URL(input.url, 'http://miolo').pathname);

    if (!path) {
      throw new Errors.NOT_FOUND({ resource: 'file', resourceId: input.url });
    }

    (input.show ? systemShowFile : systemOpenPath)(path);
  }),
  info: authedRouter.system.info.handler(async ({ context }) => context.system.queries.info()),
  ping: authedRouter.system.ping.handler(() => undefined),
  storage: authedRouter.system.storage.handler(async ({ context, input }) => context.system.queries.storage(input)),
  cacheClear: authedRouter.system.cacheClear.handler(async ({ context }) => context.system.actions.cacheClear()),
  openFolder: authedRouter.system.openFolder.handler(({ context }) => {
    context.system.actions.openFolder();
  }),
  startAtLogin: authedRouter.system.startAtLogin.handler(async ({ context, input }) => context.system.actions.startAtLogin(input)),
  browserHome: authedRouter.system.browserHome.handler(({ context, input }) => {
    context.system.actions.browserHome(input);
  }),
  botInstructions: {
    get: authedRouter.system.botInstructions.get.handler(({ context }) => context.instances.queries.botInstructions()),
    set: authedRouter.system.botInstructions.set.handler(({ context, input }) => {
      context.instances.actions.botInstructions(input.text);
    }),
  },
  notices: authedRouter.system.notices.handler(({ context, input }) => {
    context.system.actions.notices(input);
  }),
  dock: authedRouter.system.dock.handler(({ context, input }) => {
    context.system.actions.dock(input);
  }),
  quickNote: authedRouter.system.quickNote.handler(({ context, input }) => {
    context.system.actions.quickNote(input);
  }),
  customModules: authedRouter.system.customModules.handler(async ({ context, input }) => {
    await context.system.actions.customModules(input);
  }),
};
