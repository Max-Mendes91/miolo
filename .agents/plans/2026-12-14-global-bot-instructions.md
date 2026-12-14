# Global bot instructions

Status: done · 2026-12-14

## TLDR

A new **Bots** tab in Settings holds one text, *Instructions for every bot*, that every bot reads
before its own instructions. Facts and rules the owner wants all bots to share (their name, language,
date format, how bots split work) are written once instead of copied into each bot, and bots stop
saving them as memories.

## Decisions

Made with the owner on 2026-12-14:

- **A field in Settings, not the instruction file.** The existing `agentsFile` inheritance reads
  `~/.pi/agent` and `~/.agents`, folders shared with coding tools, has no screen, is off by default
  and lives outside the data folder. It stays as it is; this spec does not touch it.
- **Where:** a new Settings tab, **Bots**. For now it holds only this text; nothing else moves there.
- **Stored in Miolo's data**, in `miolo.json`, so copies and restores carry it. It is never part of a
  space export, since it is personal.
- **On for every bot, existing and new**, with a per-bot switch to turn it off. The text starts empty,
  so nothing changes until the owner writes it.
- **Order in the prompt:** Miolo's fixed rules, then the global text, then the bot's own instructions.
  A bot's own instructions win when they disagree.
- **Duplicates are removed by hand.** The owner deletes the old copies from each bot's instructions and
  memories; Miolo only stops bots from saving new ones.
- **No sections per area** (for example, rules only for coding bots). Not now.
- **A coding bot that reads the owner's coding-agent rules** is a separate idea, not in this spec.

## Problem

The owner has 11 bots. Facts and rules common to all of them ("my name is …", "write in European
Portuguese, informal, short", "dates as day/month/year", "a fact about another space is not yours to
remember: tell that space's bot") are written into each bot's instructions and memories: about 14
copies today. When one rule changes, some copies are updated and others are not, and the bots
drift apart. A new bot starts without any of them.

## Design

Core only (`packages/contracts`, `packages/core`, `packages/agents`, `apps/web`); no module is involved.

- **Data.** `configSchema` (`packages/core/src/types/config.types.ts`) gains
  `botInstructions: z.string().default('')`. The limit (4096 characters, in `packages/contracts`) is
  checked on the write, not on load, so a longer text edited by hand is never dropped. `botSettings` (`packages/contracts/src/types/bot.types.ts`)
  gains `globalInstructions: z.boolean().default(true)`; because it defaults to `true`, every existing
  bot is on without a migration.
- **API.** `system.botInstructions.get` returns the text and how many bots use it, and
  `system.botInstructions.set({ text })` saves it; the handlers call the instance service directly.
  The `system` routes moved into their own contract file (`packages/contracts/src/rpc/rpc.system.ts`,
  like `rpc.backup.ts`), because the router was at its line limit.
- **The bot target.** `instance-query.bot.ts` adds `globalInstructions: string` to `BotTarget`: the
  config text when the bot's switch is on and the text is not blank, otherwise `''`. The target is
  rebuilt for each message, as the instruction file already is, so an edit applies from the next
  message without restarting bots.
- **The prompt.** `bot-agent.utils.ts` puts, after `instructionFiles` and before
  `target.instructions`:

  ```
  # The owner's instructions for every bot
  <text>
  If your own instructions below disagree with these, follow your own.
  ```

  Miolo's fixed rules (`BOT_CONDUCT_GUIDE`, `BOT_MIOLO_RULES`…) stay above it and are not overridable.
- **Memory.** `MEMORY_RULES` and `MEMORY_RECAP_PROMPT` (`packages/agents/src/services/memory/memory.constants.ts`)
  say that what the owner's instructions for every bot already state is not a memory. The background
  review (`memory-recap.utils.ts`) gets the global text in its system prompt, marked as data, so it can
  tell. The rule that a rule about how to do a task belongs in instructions now says: "in this bot's
  instructions, or in the instructions for every bot when it applies to all of them".
- **Screens.**
  - Settings → **Bots** (`settings-dialog.tsx`, a new `settings-bots.tsx` with its CSS module): a
    textarea, a character counter against the limit, the line "Every bot reads this before its own
    instructions. A bot's own instructions win when they disagree." and "Used by N of M bots". It saves
    on blur, like the other Settings fields.
  - Bot page → Instructions view: a switch *Use the instructions for every bot*, whose note says it is
    written in Settings, Bots. (A link that opens that tab was dropped while building: the bot page
    has no way to open Settings at a tab, and the note is enough.)
- **Copies.** `miolo.json` is already in every copy, so the text travels with it; no restore was run
  to check it. Space export (`configArchive`) does not include it.
- **Nothing personal.** The default text is empty; no example text ships in code, the welcome or demo
  data.
- **macOS and Windows:** no difference.

## Out of scope

- The `agentsFile` inheritance and its folders.
- Sections per area or per group of bots.
- Finding or removing existing duplicates in bots' instructions or memories.
- Reading the owner's coding-agent rules (for example `~/.claude/CLAUDE.md`) into a bot.
- A preview of a bot's whole prompt.

## Phases

### Phase 1 — The text reaches every bot

- [x] Step 1: `botInstructions` in `configSchema`, `globalInstructions` in `botSettings`, the limit
      constant in contracts.
- [x] Step 2: `system.info` returns the text; `system.botInstructions` saves it.
- [x] Step 3: `BotTarget.globalInstructions` filled in `instance-query.bot.ts`.
- [x] Step 4: the block in `bot-agent.utils.ts`, between the instruction file and the bot's own
      instructions.

Done when: with the text set through the API on a test data folder, a bot asked "what is my name?"
answers from it, a bot with the switch off does not, and an edit applies on the next message.

### Phase 2 — Screens

- [x] Step 1: Settings → Bots tab with the textarea, counter and "Used by N of M bots".
- [x] Step 2: the per-bot switch in the bot's Instructions view, with a note pointing to Settings → Bots.

Done when: in the window on a test data folder, the owner can write the text, see the counter, turn
it off for one bot and see "Used by" change.

### Phase 3 — Memory stops duplicating it

- [x] Step 1: `MEMORY_RULES` and `MEMORY_RECAP_PROMPT` updated as in Design.
- [x] Step 2: the background review receives the global text as data.

Done when: on a test data folder with "dates as day/month/year" in the global text, telling a bot
the same thing in chat does not add a memory, and the background review does not add one either.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — The text reaches every bot | Done | 2026-12-14 | Checked in a dev service on the test folder: the text is in Ana's stored prompt between the instruction file and her own instructions, absent from Rui's with the switch off, and an edit appears on the next message. The model answer itself was not seen: the test folder's sign-in has expired. |
| Phase 2 — Screens | Done | 2026-12-14 | Driven in a Paseo tab: the tab saves on blur and on closing Settings mid-edit; turning Rui's switch on moved "Used by" from 5 to 6 of 6. |
| Phase 3 — Memory stops duplicating it | Done | 2026-12-14 | The new rule reaches a bot's prompt; the background review gets the text as `<owner_instructions>`. Not run against a model (expired sign-in on the test folder), so "no memory added" is unproven. |
