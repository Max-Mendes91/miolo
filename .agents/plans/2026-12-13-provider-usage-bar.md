# Usage on the home bar for every connected provider

Status: done · 2026-12-13

## TLDR

The home bar shows an entry for every connected model provider, not only the Claude and ChatGPT
subscriptions. Subscriptions keep their 5-hour and weekly rings exactly as today. Every other provider
gets its logo on the bar, and its popover shows what Miolo spent with it in the last 30 days, and the
balance left where the provider lets a normal API key read it. Spend on an API key stops being
invisible until requests fail with 402 or 429. From issue #26.

## Decisions

Made with the owner on 2026-12-13:

- **Subscription rings stay as they are.** Claude and ChatGPT signed in with OAuth keep the 5-hour and
  weekly rings, the same popover and the same refresh.
- **One spec, balance in the last phase.** Phase 1 (spend) works on its own; the provider balance
  comes after it.
- **An API-key provider shows only its logo on the bar.** No ring and no amount; the numbers are in
  the popover.
- **Every connected provider gets an entry**, even with nothing spent in 30 days (it shows $0).
- **Balance only where a normal inference key can read it.** Checked against each provider's docs on
  2026-12-13: OpenRouter, DeepSeek, Moonshot (global and China) and Vercel AI Gateway. Anthropic,
  OpenAI, xAI and MiniMax need an admin or management key; Gemini, Groq, Mistral, Together,
  Fireworks and Z.ai have no such endpoint for a normal key. Those show spend only.

Changed while building, 2026-12-13:

- **Spend is kept for 5 minutes, not 60 seconds.** On a copy of a real data folder (14 bots, 9,537
  calls in 30 days), one read took 0.6 to 1.4 s and blocks the service, so the home bar's poll every
  minute would have cost that every minute. It is now kept in the bot service
  (`bots.queries.providerSpend`), the same 5 minutes as the rings. New spend shows on the bar within
  5 minutes.
- **A subscription whose rings can't be read shows no spend.** Its cost is only an estimate at API
  rates, which would mislead on a subscription. It keeps its logo and says "Plan usage couldn't be
  read". Subscriptions stay first on the bar, with or without rings.
- **The balance row shows the share left ("63% left")**, not "of $20.00", which did not fit the
  row.

## Problem

The rings on the home bar come from `PROVIDER_LIMITS_IDS` in
`packages/agents/src/services/provider/provider.constants.ts` (`anthropic`, `openai-codex`), and only
when signed in with OAuth (`provider-query.limits.ts`). A person with an OpenRouter key and a DeepSeek
key sees nothing on the bar at all, so it looks as if no provider were in use. Their spend is in the
Usage dialog's Models tab, a click away and per model, with no balance. They find out the key ran dry
when a bot's request fails with 402.

## Design

**Orbs:** Orbs has no provider usage or balance on its home or anywhere else (checked
`references/orbs`, 2026-12-13), so there is nothing to follow; this extends Miolo's own rings.

Everything lives in the core: provider ids and billing URLs are model providers, not a module's
domain, the same as the Claude and ChatGPT usage URLs already there.

### Contract (`packages/contracts/src/types/provider.types.ts`)

`providerLimits` gains three fields; a subscription keeps every field it has today:

- `credential: 'oauth' | 'api_key'`
- `spend: { cost, tokens, calls, priced } | null`: the last 30 days, summed over every bot. `null`
  for subscriptions (they keep today's popover); the provider query sets zeros on every other entry,
  and the handler fills those in.
- `balance: { remaining: number | null, limit: number | null, used: number | null, currency: string } | null`:
  `null` where the provider has no balance endpoint, or the reading failed.

An API-key entry has empty `windows` and `models`, `email: null`, `plan: null`, `resets: null`.

### Service

- `providerQueryLimits` returns an entry for **every connected provider** (the same `connected` test
  as `providerQueryList`). `anthropic` and `openai-codex` on OAuth read their rings as today. If that
  reading fails or is empty, the entry stays, with empty windows. Any other provider, OAuth or key, gets
  an entry with `credential` set and no windows.
- **Spend** is added in the `providers.limits` handler in `packages/core/src/rpc/rpc.providers.ts`,
  the same way `providers.list` already adds settings from `context.instances`. It calls
  `context.bots.queries.providerSpend()`, which runs the existing 30-day usage query, sums
  `report.models` by `provider` and keeps the result for 5 minutes. No new usage reader: the
  numbers are the ones the Models tab shows for the same 30 days.
- **Balance** (phase 2): `providerBalanceSources` in `packages/agents/src/types/provider.types.ts`,
  one row per provider with its URL and a zod schema that validates the answer and turns it into
  `balance`. The provider's own key
  comes from `runtime.getAuth(providerId)`, the same as the subscription readers. The reading uses the
  existing `deps.limits` cache: every 5 minutes, with backoff on failure, the same as the rings.
  - OpenRouter `GET https://openrouter.ai/api/v1/key`: `limit`, `limit_remaining` (null when the key
    has no limit), `usage`; USD.
  - DeepSeek `GET https://api.deepseek.com/user/balance`: `balance_infos[].total_balance` with its
    `currency` (USD or CNY), the first entry whose currency is USD, otherwise the first one.
  - Moonshot `GET https://api.moonshot.ai/v1/users/me/balance` (`moonshotai`, USD) and
    `https://api.moonshot.cn/v1/users/me/balance` (`moonshotai-cn`, CNY): `available_balance`.
  - Vercel AI Gateway `GET https://ai-gateway.vercel.sh/v1/credits`: `balance`, `total_used`; USD.

### Window (`apps/web`)

- `HomeLimits` draws one button per entry. Subscriptions are drawn as today (rings and level colour).
  Any other entry is its `ProviderLogo` in the same 30 px button with no ring. Order: subscriptions
  first, then the rest by 30-day cost, highest first.
- `HomeLimitsPanel` for an API-key entry: the header with the logo and name, and "API key" where a
  subscription shows its plan. Then rows for "30 days" (cost, with "no price" when `priced < calls`),
  tokens and calls, and, when `balance` is set, "Balance": the amount left in its currency, with a bar
  of the share used when there is a `limit`. The "All usage" tab lists every entry: subscriptions
  first, by their highest ring as today, then the rest by cost.
- The Usage dialog's Limits tab (`usage-limits.tsx`) keeps showing only entries with windows, so it
  is unchanged.
- The home bar polls every 60 s as today (`use-provider-limits.ts`).

### macOS and Windows

Nothing differs: HTTP calls from the service and React in the window.

## Out of scope

- Spend for subscriptions (a subscription isn't billed per token; its popover stays as it is).
- Admin or management keys to read Anthropic, OpenAI, xAI or MiniMax spend from the provider.
- Warnings or notices when a balance runs low.
- A range other than 30 days on the bar.

## Phases

### Phase 1 — An entry and 30-day spend for every connected provider

- [x] Step 1: add `credential`, `spend` and `balance` to `providerLimits` in contracts; `balance` is
  always `null` in this phase.
- [x] Step 2: `providerQueryLimits` returns every connected provider; subscription readings unchanged.
- [x] Step 3: the `providers.limits` handler adds 30-day spend per provider from
  `context.bots.queries.usage`. Time it on a copy of a real data folder; if one call takes over
  100 ms, keep the sum for a while (it took 0.6–1.4 s; kept for 5 minutes in the bot service).
- [x] Step 4: `HomeLimits` draws a logo-only button for API-key entries, ordered as above.
- [x] Step 5: `HomeLimitsPanel` shows the API-key header, the spend rows, and every entry under
  "All usage".
- [x] Step 6: `UsageLimits` shows only entries with windows.

Done when: in dev, on a test data folder with Claude on OAuth and an OpenRouter key connected (and a
bot that ran on OpenRouter), the bar shows the Claude rings as before and an OpenRouter logo. Its
popover shows the same 30-day cost and tokens as the Usage dialog's Models tab for OpenRouter. A
connected key with no calls shows $0. `miolo-green` passes.

### Phase 2 — Balance where the provider gives it

- [x] Step 1: `providerBalanceSources` with OpenRouter, its zod schema and reader, cached in `deps.limits`.
- [x] Step 2: the panel's "Balance" row (amount left; bar when there is a limit).
- [x] Step 3: DeepSeek, Moonshot (global and China) and Vercel AI Gateway readers.

Done when: with an OpenRouter key, the popover shows the balance that `GET /api/v1/key` answers. A
failed or refused reading leaves the entry with spend only and retries with backoff. `miolo-green`
passes.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — An entry and 30-day spend for every connected provider | Done | 2026-12-13 | Driven in dev on a copy of the test folder with fake OpenRouter and DeepSeek keys: OpenRouter's popover matched the records ($0.11, 41k tokens, 3 calls), DeepSeek showed $0. The Claude rings path was not seen live: the test folder's Claude login expired on 2026-12-06. |
| Phase 2 — Balance where the provider gives it | Done | 2026-12-13 | A real refusal (OpenRouter 401 on the fake key) left spend only. The docs' sample answers for all five sources parsed right. The Balance row and bar were seen in the page with OpenRouter and DeepSeek answers mocked by a preload in `.local/mocks/`. No real balance key was used. |
