# Miolo — architecture

Draft 4, 2026-11-13. **Miolo** (Portuguese for both "brains" and "the core") is a desktop app for
macOS and Windows: a small **core**, and everything else a **module** built from optional parts.
This draft describes what the code does today; what is not built yet is marked **planned**.

In the window a card is called a **space** (decided with the owner on 2026-11-11): "add a space", "the
space's settings". The code and this document keep `instance` and `card`.

Miolo builds on other open-source projects; their licences are in `THIRD_PARTY_NOTICES.md`.

## Rules

1. **A small core.** The core knows nothing about mail, machines or links. It only knows modules.
2. **A module takes only the parts it needs.** Settings, a card, a Board, tools, notes: each is
   optional.
3. **Nothing personal in the core.** Accounts, paths, bot names and memory sources live in modules
   and settings.
4. **Runs with the window closed.** Routines never depend on a window being open.
5. **One look.** Compact cards, panes and motion, the same everywhere.

## Two programs

```
 window ── apps/window (Electrobun shell) + apps/web (the page it draws) ──┐
   home: cards around the brain · space window: bot rail, chat, Board     │
 ──────────── oRPC over HTTP on 127.0.0.1, token + cookie ────────────────┘
 service ── apps/service (Bun), always running ─────────────────────────────
   core: loader · instances · settings · secrets · cards · brain · sign-in · system
   agents: bots · routines · questions · collaboration · MCP · secret proxy
   enabled module instances
```

- **The window** is an Electrobun shell (`apps/window`) that finds the service through its lock
  file, starts it when it is not running, and opens its page. The page is `apps/web` (React, CSS
  modules); it only draws and sends actions.
- **The service** (`apps/service`) does everything else and keeps running when the window is
  closed: reads data, runs bots and routines, keeps settings and secrets. Apart from the window
  finding and starting it, it is the only part that touches files, the network or a model: one
  process, a lock, oRPC.
- **The connection.** At start the service bundles `apps/web` and serves it on
  `127.0.0.1:<random port>`. It writes `service.json` in the data folder (pid, port, token) as its
  lock. The window opens `/open?token=…`, which sets an httpOnly cookie; every oRPC call carries the
  token or that cookie. The contract between the two is `packages/contracts`.
- **Start at login** is a toggle in Settings: a LaunchAgent plist on macOS (it takes effect at the
  next login), the `HKCU\…\Run` key on Windows.

## The window

- **Home**: the 3D brain in the centre, the spaces as cards around it, wired to it. Each card shows
  its state (broken, needs you, busy, calm) and the faces of its bots. Bots without a space float on
  their own. The toolbar adds a space and opens Settings.
- **Space window**: a card opens it. A rail of the space's bots on the left, the chosen bot's chat,
  and a pane beside it with the module's Board, the space's or a bot's settings, or the new-bot form.
- **Mini chat**: a bot's face on the home opens a small chat below its card, without the space window.
- **Welcome**: a first run, with no spaces, explains spaces, modules and bots, connects a model, and
  offers the Space Builder, a bot that sets up spaces in its chat; creating it opens that chat.
- **The "+"**: first "What do you want to add?", three choices that each say what they are (ask the
  Space Builder, a space, a bot); then the chosen one's step. A space: the installed kinds, the chosen
  kind's parts and suggested bots, created together. A bot: a name and where it lives, then its chat.
- **A bot without a space** opens with tabs in its window's bar, one per space it looks after; a tab
  shows that space's Board beside the bot's chat, and "Open space" opens the space's own window. On
  the home screen, a space given to such a bot is placed next to it on the ring until dragged.

## A module

A folder. Every file is optional except `module.ts`, and its presence is what turns a part on (Open
Mercato's convention). A module with only `card.tsx` and `state.ts` is a card that shows something;
add `tools.ts` and the bots of its spaces can act with it.

```
<module>/
  module.ts        required: id, name, description, icon (an emoji or an inline SVG), version, requires, single, example (one question for its bot); hidden keeps it off the list of new spaces unless a space already uses it
  settings.ts      its settings (zod); the settings form is drawn from it. A field's meta can make
                   it a secret, a sign-in, a secret handed to bots by name with its allowed hosts, or a
                   `choices` list (checkboxes; the stored list holds the unticked values)
  state.ts         the card's state: broken, needs you, busy or calm, with a reason
  data.ts          what its Board shows, read in the service
  card.tsx         a card on the home screen
  board.tsx        the Board pane of the space window; it gets `ask(text)`, which sends a request to the
                   space's bot and opens its chat, and `run(tool, input)`, which runs one of the
                   module's own tools as the owner (a tool that `writes` asks first, in the Board)
  peek.tsx         a mini Board: a small view opened from an arrow under the card, floating on the home
                   screen, dragged and pinned by the owner (kept with the card's place); it gets the
                   Board's data, and the owner or the Space Builder can turn it off per space
  tools.ts         what the bots of its spaces may call; a tool that `writes` asks first
  notes.ts         notes it adds to the brain
  signin.ts        a sign-in to an outside account: device flow, an account found on the computer
  bots.ts          bots it suggests, each with a one-line `about` and the routines it brings (name,
                   prompt, cron in the computer's time zone); adding the space with a bot ticked
                   creates the bot and its routines (decided 2026-11-12, routines 2026-11-13)
  choices.ts       the options of its `choices` settings fields, read in the service
  README.md
```

Planned, built when the first real module needs them: `memory.ts` (what a module remembers),
`events.ts` and `subscribers/` (events between modules), `slots.ts` (pieces added to another
module's card or Board), and `permissions` in `module.ts`.

A module builds on `packages/module-kit`, and on `packages/ui` for its card and Board.

### Instances

A module can be turned on many times, each **instance** (space) with its own settings, secrets, data
folder, card and bots: two mail accounts, a personal and a work issue tracker. A module that makes
sense only once says `single` in `module.ts`. Spaces are added, turned off and removed from the window.

### Rules between modules

- **A module never imports another.** Today it reaches another only through that module's tools; events
  and slots are planned.
- **`requires`** lists modules it cannot work without; the app refuses to start it otherwise. An
  optional partner is used only if present, and its absence never breaks anything.
- **Its data is its own.** Other modules see it only through its tools.

### Where modules come from

- **Official modules live in `modules/` of this repository for now**, beside `hello`, a tour of what a
  space can do on made-up data, and arrive through pull requests. New modules start from
  `packages/module-template`, whose `MODULE.md` describes the format. They may move to a repository of their own later; nothing in the core
  depends on where they are, because the loader reads module folders either way.
- **Custom modules** live in a folder of their own, listed in `moduleDirs` in `miolo.json`.
- **Found at start, each on its own.** The service scans the module folders and compiles each module
  with `Bun.build` into `<data>/module-builds/<module>/<hash>/`: a service bundle (`module.ts` and
  the service parts) that the service loads, and a view bundle (card, Board, mini Board and their CSS)
  that the page loads at run time from `/modules/…`. `react`, `zod`, `@miolo/ui`, `@miolo/contracts`
  and `@miolo/module-kit` stay out of the bundles and are handed in by Miolo, so there is one copy of
  each. A module that fails to build, load or pass its checks is marked broken with the reason and the
  rest start; calls into a module time out.
- **Custom modules run in a process of their own** (modules-as-plugins Phase 3). A module outside
  `modules/` starts only when "Allow modules from outside Miolo" is on (`customModulesEnabled`, off by
  default), each in a Bun process that answers zod-checked messages over `ipc`; secrets reach it only
  through the calls that ask for them. A crash or a hang stops that process and turns its cards red;
  official modules are called directly inside the service.
- **Modules change while Miolo runs** (modules-as-plugins Phases 4–7). One queue runs every load,
  reload, switch change, install, update and removal; a reload replaces a module only when the new
  version starts. Modules installed from a git link live in `<data>/modules/<id>/`, recorded in
  `sources.json`. A tool may return `{ kind, data, text }`, drawn in the chat by the module's
  `results.tsx`. A bot with "Can build modules" writes modules in `<data>/modules/` from a catalogue
  (the template's `MODULE.md`, example modules, `packages/ui/src/components/README.md`), starting each one
  from `packages/module-template`.

## Bots

- **Bots are the owner's.** They are made in the window, per space, or with no space (kept under the
  `~` key). A module only suggests bots through `bots.ts`; this reverses "bots are not module parts"
  (2026-11-11).
- **A bot's settings**: name, face, instructions, model and fallback, permission, always-allowed
  tools, inherited resources (skills, instruction file, MCP, plugins), secrets, the spaces it
  manages, and whether it can manage spaces (list, add, rename, turn on or off, asking first). A bot
  gets its own space's tools and those of every space it manages, named
  `<space id>__<tool>`.
- **Engine: pi** (`pi-durable`, `pi-ai`, `pi-coding-agent`, `pi-mcp`, all MIT). Claude and GPT; each
  bot picks its model and a fallback.
- **One durable store per bot**: its whole conversation, kept across restarts. Older parts are
  summarised (compaction) at half the model's context window, or three quarters under 512K, changeable
  per bot, but never lost: `bot_search` finds any message of any of the bot's conversations through a
  full-text index beside the store (`recall.sqlite`).
- **Permission modes**: read-only, ask, auto, full, bypass. Auto asks Jev, TypeSafe's classifier (from OpenRouter, TypeSafe, OpenCode or Cloudflare, chosen in Settings), about each write that ask would put to the owner, with the owner's own Allow automatically / Ask first rules; it runs when Jev is at least 90% sure it is safe and no ask-first rule applies, and otherwise (or with Jev off) asks the owner. Jev never decides what always asks. A new bot starts on full (decided
  2026-12-04): it writes without asking, except for what always asks (creating, changing or deleting
  bots and spaces, workflows, screen capture, risky or system commands). Ask makes every write wait for
  the owner, shown as a question on the card, the face and the chat (every write by an agent is a
  pending action the owner confirms). Bypass is set only by the owner; no bot,
  module suggestion or Space Builder can give it. A bot keeps the level it was created with.
- **Bots may not change Miolo itself**: whatever its level, even bypass, a bot asks before it writes
  inside Miolo's data folder outside its own folder and the data of the spaces it works in (Miolo's
  settings, other bots, other spaces), with the file tools or the shell. The shell check is a guard
  against mistakes, not a sandbox.
- **Routines**: a durable task per routine that sleeps without calling a model and wakes at the
  time; a run missed while the computer was off happens once. Before it runs, it checks that the bot has
  a model it can sign in to; three failures in a row pause it, with one note in the bot's chat; a run
  with nothing to report answers `[SILENT]` and lights nothing. A routine is the bot's: every bot has
  routine tools and makes routines when asked in its chat; the window lists, edits, pauses and removes
  them.
- **Working together**: a bot can ask or message another bot, notify the owner, start subagents, and
  create or change bots (always asking the owner).
- **Instructions for every bot**: one text in Settings → Bots, kept in `miolo.json`, that every bot
  reads after Miolo's own rules and before its own instructions, which win when they disagree. On for
  every bot, with a switch per bot; bots never save what it says as a memory (2026-12-14).
- **Instructions and skills**: each bot's own, set in the window, plus a shared library: the user's
  `~/.agents` folder and pi's agent folder (skills, instruction file, plugins, MCP). Each bot takes
  none, a list or all of the shared skills; a list by default, since every skill costs every turn.
- **Secret proxy**: a bot's commands see placeholders; a local proxy swaps in the real value only on
  HTTPS to the hosts allowed for that secret.
- **The main agent** (planned): one conversation above every module, whose tools are every module's
  `tools.ts`.

## Memory

| Kind | What | Where |
|---|---|---|
| **A module's own data** | What the module must remember to work | Its instance's data folder; a SQLite database per instance is planned |
| **A bot's conversation** | Everything said to it | The bot's pi store (`bot.sqlite`), searched through `recall.sqlite` (FTS5) |
| **A bot's memory** | Lasting facts about the owner, learned or written by them; files it keeps | `memories.json` in the bot's folder (at most 256; `memory_remember`, `memory_forget`, `memory_search`, committed when the answer finishes; a background review every 20 answers, after 15 min idle, or on /reset); the most important go into every chat. A space's shared facts are `space-memories.json` in its folder (`space_remember`). Files stay in `files/` (`file_write`) |
| **Memory modules** | Notes kept elsewhere: a folder of markdown, a vector database | A module with `notes.ts` |

Every bot can search and read everything Miolo knows (`brain_search`, `brain_read`): spaces, bots,
routines, every bot's notes and files, and the notes of memory modules. That index is what the brain
on the home screen draws. Each computer runs its own Miolo with its own memory; nothing is shared
between them but module code. The illustrated version is `docs/miolo-memory.html`.

## Core

| Piece | Where |
|---|---|
| Home, cards, space window, mini chat, welcome | `apps/web` |
| The brain in the centre | `apps/web`, `packages/core` (brain) |
| Module loader, instances, `miolo.json` | `packages/core` (module, instance, config) |
| Settings, drawn from `settings.ts` | `packages/core` (settings) |
| Secrets | `packages/core` (secret): the OS keychain through `Bun.secrets`; see Decided for the one exception |
| Sign-in: a module's device flow, model providers, MCP OAuth | `packages/core` (sign-in), `packages/agents` (provider, bot-mcp) |
| Card states | `packages/core` (card) |
| Bots, routines, questions, collaboration, subagents | `packages/agents` |
| Start at login, opening links | `packages/core` (system) |
| Connection between window and service | `packages/core` (rpc, lock), `packages/contracts` |
| Errors | `packages/errors` |
| Events and slots | planned |
| Main agent | planned |

## Repository

```
miolo/
  apps/window/         the Electrobun shell: finds or starts the service, opens its page
  apps/web/            the page the window draws (React, CSS modules)
  apps/service/        the service
  packages/core/       loader, instances, config, settings, secrets, cards, brain, sign-in, system, rpc
  packages/agents/     pi and the bots: routines, questions, MCP, providers
  packages/contracts/  the types and schemas the window and the service share
  packages/errors/     error codes
  packages/module-kit/ what a module builds on
  packages/module-template/ the folder a new module is copied from, and the module format (MODULE.md)
  packages/ui/         Arc's free components, the card and bot faces, tokens and motion
  modules/hello/       a tour of Miolo on made-up data; official modules will sit beside it
  scripts/             the service check
```

## Plan

1. **Hello window**: an Electrobun window talking to Bun, on macOS and Windows 11 x64. Done.
2. **Minimal core**: loader, instances, settings, cards, the service. Done on macOS; the window's
   drawing on Windows is still to be checked on a real PC.
3. **First real module**: card, board, tools, a bot, a routine, a question. A GitHub module proved the
   core pieces and was removed in #23. The GitHub module of 2026-11-13
   (`2026-11-13-github-module.md`) was taken out on 2026-12-03: it confused people who do not code.
   GitHub is now a connected account (its MCP server), and a GitHub space is built with the Space
   Builder like any other; official modules come back in a set of their own.
4. **More modules**, then a Builder module whose agent writes new modules.

## Decided

- **Runtime: Electrobun + Bun**, TypeScript throughout.
- **Local connection: oRPC over HTTP on `127.0.0.1`** with a token made at each start, the same on
  macOS and Windows (2026-11-10). The service also serves the page; the window opens it with the token,
  which it keeps as a cookie.
- **Two computers, one core:** shared code is generic; accounts, keys and data stay in each
  computer's settings.
- **Official modules live in this repository for now** (`modules/`); the core still names none of them,
  so moving them to a repository of their own later changes no core code.
- **Pi over a single-vendor harness**, so bots can mix Claude and GPT.
- **Modules are found at start**, built-in and custom alike, and compiled per module (2026-11-16,
  modules-as-plugins Phase 2). The page no longer depends on which modules exist; a build is reused
  until the module's files change.
- **Modules are written as code**, in a folder, through a pull request, or by a bot with "Can build
  modules" (2026-11-17), which writes only in `<data>/modules/` and asks before every write. Spaces
  are added and removed from the window.
- **Bots are the owner's**; a module may suggest them in `bots.ts` (2026-11-12, reversing
  2026-11-11).
- **Bots without a space** (2026-11-12): kept under `~`, and any bot may manage other spaces.
- **Start at login**: a LaunchAgent plist on macOS, the `HKCU` Run key on Windows.
- **Secrets in the OS keychain** (`Bun.secrets`). One known exception, to fix later: model
  credentials live in `providers.json` in the data folder, plain JSON written by pi. Custom models and
  provider settings live in `models.json` beside it; pi's own `~/.pi/agent/models.json` is not read (2026-11-23), so a
  key left there for the pi command line never replaces a sign-in made in Miolo.
- **This computer's config** lives in `miolo.json` in the data folder (`~/Library/Application
  Support/Miolo`, `%APPDATA%\Miolo`): extra module folders, the instances with their settings and
  bots, and the welcome's progress. Each instance gets its own data folder, and each bot a folder in it.

## To decide

1. **The main agent's name**, and whether it ships as a default-on official module.
2. **Storage for modules**: a SQLite database per instance, when the first real module needs one.
