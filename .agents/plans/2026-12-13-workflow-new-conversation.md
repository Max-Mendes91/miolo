# Workflow bot box: run in a new conversation

Status: done · 2026-12-13

## TLDR

A workflow's bot box gets a choice of where it works: the bot's Main chat, as today, or a new conversation each
time the workflow runs. With the new choice, every run opens its own tab in that bot, named after the workflow and
the time, and the task starts there on its own. One job per clean chat, without the owner opening it, and without a
bot ever talking to itself: the workflow opens the conversation.

## Decisions

Made with the owner on 2026-12-13:

- **A bot never opens a conversation with itself.** The owner's call: that is not how bots should work. The
  workflow opens it; the bot only works in it.
- **Tab name:** the workflow's name and the run's day and time, "Next prospect · 13 Dec 10:42".
- **The same bot in two boxes of one run:** both use the one new conversation of that run, so the second box sees
  what the first did.
- **The end box "a message in a bot's chat":** goes to the new conversation of that run when that bot has one,
  otherwise to Main as today.
- **Bots starting a workflow** (for example a bot archives a case and starts "Next prospect"): a separate spec,
  after this one. Today a workflow starts by hand, on a schedule or on a space event.
- **@-mentions of threads in the chat:** a separate spec, after this one.

## Problem

A friend works prospects one by one with a bot: one prospect per chat, renamed by hand. When a prospect is
dismissed, he wants the next one to start in a new chat without him opening it and typing the prompt. Today a
workflow's bot box always submits its task to the bot's Main chat (`bot-action.workflow-ask.ts` opens the bot with
no conversation id), and a bot refuses to message itself (`collaboration-query.recipient.ts`), so every automatic
job lands in Main, mixed with everything else.

## Design

All in the core; no module is involved.

- **Contracts** (`packages/contracts/src/types/workflow.types.ts`): the `bot` node gains
  `chat: z.enum(['main', 'new']).default('main')`, so stored workflows keep working unchanged. A run gains
  `conversations: z.record(z.string(), z.number().int()).catch({})`: per bot (`instanceId/botId`), the conversation
  this run opened, kept with the run so a box retried after a condition loops back, or a run resumed after a
  restart, keeps writing in the same tab.
- **Running** (`packages/core/src/services/workflow/workflow-run.utils.ts`): before a bot box with `chat: 'new'`
  asks its bot, the run looks up that bot in `run.conversations`; when it has none, it opens one through a new
  workflow dependency `newConversation` (wired in `apps/service/src/service-start.ts` to the bot service's
  existing `newConversation` action, which also opens the tab), named `<workflow name> · <d MMM HH:mm>` in the
  computer's time zone, the workflow's name cut so the whole fits the 80-character limit, and records it. The ask
  then carries that `conversationId`.
- **Asking** (`packages/agents/src/services/bot/bot-action.workflow-ask.ts`): `BotWorkflowAskParams` gains an
  optional `conversationId`; `botConfigure` already opens that conversation when given one. Absent, it stays Main.
- **End box:** with `target: 'chat'`, it asks with the run's conversation for that bot when there is one.
- **Bot tools** (`workflow_create`, `workflow_update`): a bot step gains the same optional `chat` field, described
  as "main: the bot's Main chat; new: a new conversation each run, named after the workflow", so a bot that
  builds a workflow can choose it too. Creating or changing a workflow still asks the owner first.
- **Test runs** behave like real ones: a test of a box with `chat: 'new'` opens its own tab, so what the owner
  tests is what will happen.
- **Page** (`apps/web/src/components/workflow/workflow-box.tsx`): under the bot picker, a small segmented control
  "Works in: Main chat · A new chat each run", with Arc's `SegmentedControl`. The box on the canvas says
  "new chat each run" under the bot's name when chosen. Copy in English.
- **macOS and Windows:** nothing differs; it is all service and page.

## Out of scope

- Closing or archiving the tabs that runs open: they stay in the tab bar like any conversation, and closing one
  goes through the close-chat memory review.
- Bots starting workflows, and @-mentions of threads (each its own spec).
- Choosing an existing conversation for a box ("always this tab"): only Main or a new one.

## Phases

### Phase 1 — The service

- [x] `chat` on the bot node and on the tool's bot step, `conversations` on the run.
- [x] The run opens and records the conversation, the ask and the end box use it.

Done when: on a test data folder with the mock model, a workflow "Next prospect" with Ana's box set to a new chat,
started by hand twice through RPC, leaves two new tabs in Ana named "Next prospect · …", each holding its task and
answer; a second Ana box in the same workflow answers in the same tab; an end box to Ana's chat writes there; and
a workflow left on Main behaves exactly as before.

### Phase 2 — The page

- [x] The "Works in" control in the bot box. The canvas hint was dropped: the control sits in the box on the canvas and already shows the choice.

Done when: in a Paseo tab on the test folder, choosing "A new chat each run", saving and pressing Run opens a new
tab in Ana's chat with the task, the same works with `?mobile`, and the full gate is green.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — The service | Done | 2026-12-13 | RPC on a test folder with the mock model: two runs of "Next prospect" opened two tabs "Next prospect · 13 Dec 09:47" in Ana, each with both boxes' tasks and the end message; a workflow left on Main still wrote to Main. |
| Phase 2 — The page | Done | 2026-12-13 | In the browser: one box on Main, one on New; Run wrote the first task in Main and opened "Next prospect · 13 Dec 09:50" for the second; the tab shows on `?mobile`. No canvas hint (see step). |
