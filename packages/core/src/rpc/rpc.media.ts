import { authedRouter } from './rpc.procedures';

export const media = {
  list: authedRouter.media.list.handler(({ context, input }) => context.media.queries.list(input)),
  read: authedRouter.media.read.handler(({ context, input }) => context.media.queries.read(input)),
  save: authedRouter.media.save.handler(({ context, input }) => context.media.actions.save(input)),
  removeMany: authedRouter.media.removeMany.handler(({ context, input }) => context.media.actions.removeMany(input)),
  remove: authedRouter.media.remove.handler(({ context, input }) => {
    context.media.actions.remove(input);
  }),
};
