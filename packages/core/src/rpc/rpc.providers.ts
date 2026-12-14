import { authedRouter } from './rpc.procedures';

export const providers = {
  list: authedRouter.providers.list.handler(({ context }) => ({
    ...context.providers.queries.list(),
    defaultModel: context.instances.queries.defaultModel(),
    backgroundModel: context.instances.queries.backgroundModel(),
    closeMemory: context.instances.queries.closeMemory(),
  })),
  connect: authedRouter.providers.connect.handler(({ context, input }) => context.providers.actions.connect(input)),
  session: authedRouter.providers.session.handler(({ context, input }) => context.providers.queries.session(input)),
  answer: authedRouter.providers.answer.handler(({ context, input }) => context.providers.actions.answer(input)),
  cancel: authedRouter.providers.cancel.handler(({ context, input }) => {
    context.providers.actions.cancel(input);
  }),
  disconnect: authedRouter.providers.disconnect.handler(async ({ context, input }) => context.providers.actions.disconnect(input)),
  models: authedRouter.providers.models.handler(({ context }) => context.providers.queries.models()),
  limits: authedRouter.providers.limits.handler(async ({ context }) => {
    const limits = await context.providers.queries.limits();
    const spend = context.bots.queries.providerSpend();

    return limits.map((account) => {
      const measure = spend.get(account.providerId);

      return account.spend && measure
        ? { ...account, spend: { cost: measure.cost, tokens: measure.tokens, calls: measure.calls, priced: measure.priced } }
        : account;
    });
  }),
  detect: authedRouter.providers.detect.handler(async ({ context }) => context.providers.queries.detect()),
  setDefault: authedRouter.providers.setDefault.handler(({ context, input }) => {
    context.instances.actions.setDefaultModel(input);
  }),
  setBackground: authedRouter.providers.setBackground.handler(({ context, input }) => {
    context.instances.actions.setBackgroundModel(input);
  }),
  setCloseMemory: authedRouter.providers.setCloseMemory.handler(({ context, input }) => {
    context.instances.actions.setCloseMemory(input);
  }),
  webSearch: authedRouter.providers.webSearch.handler(async ({ context }) => context.webSearch.queries.state()),
  piLogins: authedRouter.providers.piLogins.handler(({ context }) => ({
    isAvailable: context.providers.queries.hasPi(),
    isOn: context.instances.queries.piLogins(),
  })),
  setPiLogins: authedRouter.providers.setPiLogins.handler(async ({ context, input }) => {
    context.instances.actions.piLogins(input.isOn);

    return context.providers.actions.piLogins(input.isOn);
  }),
  setWebSearch: authedRouter.providers.setWebSearch.handler(async ({ context, input }) => context.webSearch.actions.save(input)),
  judge: authedRouter.providers.judge.handler(async ({ context }) => context.judge.queries.state()),
  setJudge: authedRouter.providers.setJudge.handler(async ({ context, input }) => context.judge.actions.save(input)),
  setJudgeRules: authedRouter.providers.setJudgeRules.handler(async ({ context, input }) => context.judge.actions.rules(input)),
};
