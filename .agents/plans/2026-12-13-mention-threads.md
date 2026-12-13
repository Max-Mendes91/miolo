# Mention threads in the chat with @

Status: done · 2026-12-13

## TLDR

Typing `@` in a bot's chat lists that bot's own conversations and threads next to the bots; typing `@Rui/` lists
Rui's. Picking one writes a readable mention like `@Rui/Smoke check` and tells the bot which conversation it is, so
the owner can say "see what Rui said in @Rui/Smoke check and answer him there" or "sum up @Holiday trip". The tools
for this already exist; what is missing is a way for the owner to point at a conversation.

## Decisions

Made with the owner on 2026-12-13:

- **What the list shows:** after `@`, this bot's conversations (its tabs and its threads with other bots) next to
  the bots it already lists; after `@<bot>/`, that bot's conversations.
- **What the text shows:** the readable name, `@Rui/Smoke check` or `@Holiday trip`; the page keeps the
  conversation's id behind it.
- **A bot's own conversations are read-only to it:** Ana may read `@Holiday trip`, never write in it, because a bot
  does not talk to itself.
- **Phone:** the same as the computer.

## Problem

The owner sees conversation ids only in a tab's tooltip ("Ana/t-940") or through Copy id, and has to paste them by
hand to point a bot at another chat. Yet the bot already has the tools: `bot_history` reads another conversation of
its own by id, `bot_read` reads a conversation of another bot the owner names ("Rui/t-613"), and `bot_ask` and
`bot_message` talk in a named thread of another bot. Today `@` only lists bots (`chatSuggestions` in
`apps/web/src/components/chat/chat.utils.ts`) and `chatMentionNotes` only says "ask that bot".

## Design

All in the page, in `apps/web/src/components/chat/` and `apps/web/src/hooks/`; no change to the service or to any tool.

- **Suggestions** (`chatSuggestions`): with a token `@<text>`, the list shows the bots, as today, then this bot's
  conversations whose name starts with `<text>`: its tabs, Main and its threads with other bots (from the
  conversation list the chat already loads), each with a note "Read this chat" or "Thread with Rui". With
  `@<bot>/<text>`, it lists that bot's conversations, loaded once with `rpc.bots.conversations` for that bot when
  the slash is typed. The token stops at a space, as today, so the owner types the start of a name and picks it.
- **What gets inserted:** `@<name> ` for this bot's own, `@<bot>/<name> ` for another bot's. When two conversations
  share a name, the list shows both with their ids and the inserted name gets ` (t-<id>)` appended, so it stays
  unambiguous.
- **What the bot is told** (`chatMentionNotes`, which already adds hidden notes on send): `useChatMentions` keeps
  the bots' ids beside their names, and the composer keeps the mentions it inserted (name → instance, bot,
  conversation id). On send, for each one still in the text, it adds:
  - own: `(The owner points to your conversation "<name>" (id <id>): read it with bot_history and conversationId
    <id>. Do not write there.)`
  - another bot's: `(The owner points to <bot>'s conversation "<name>" ("<bot>/t-<id>"): read it with bot_read, or
    talk there with bot_ask or bot_message and thread "<bot>/t-<id>", as the owner asks.)`
- **Read-only own chats** need no new guard: no tool lets a bot write into another conversation of its own
  (`collaboration-query.recipient.ts` refuses a bot messaging itself), and the note says so.
- **Phone:** the phone uses the same composer, so it gets the same list.
- **macOS and Windows:** nothing differs; it is all page.

## Out of scope

- Mentions in a bot's own replies, or bots mentioning conversations to each other.
- Showing a mention as a chip or link in the sent message; it stays text, as bot mentions do today.
- Changing `bot_read`, `bot_history`, `bot_ask` or `bot_message`.

## Phases

### Phase 1 — The list and the notes

- [x] `useChatMentions` keeps ids; `chatSuggestions` lists own conversations after `@` and another bot's after `@<bot>/`.
- [x] The composer remembers inserted mentions; `chatMentionNotes` adds the two notes, and names that repeat get their id. Built without a separate memory in the composer: on send, `chatMentionNotes` matches the text against the conversation lists already loaded (the readable name, with ` (t-<id>)` when it repeats, is unique), which gives the same result with less state.

Done when: in a Paseo tab on a test data folder with the mock model, typing `@Hol` in Ana's chat offers "Holiday
trip", typing `@Rui/` offers Rui's conversations, sending "sum up @Holiday trip" gives Ana a hidden note naming
conversation 940 and `bot_history` (checked in the mock's log), sending "answer @Rui/Smoke check" names
"Rui/t-613" and `bot_ask`, the same works with `?mobile`, and the full gate is green.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — The list and the notes | Done | 2026-12-13 | In a Paseo tab on a test folder with the mock model: `@Hol` offered "Holiday trip"; `@Rui/` listed Rui's chats with "Conversation 4 (t-417)" and "(t-429)" told apart; the sent messages carried the notes naming id 940 with `bot_history` and "Rui/t-613" with `bot_ask`/`bot_message`, and no "ask Rui" note; the same list on `?mobile`. Logic in `chat-mention.utils.ts`. |
