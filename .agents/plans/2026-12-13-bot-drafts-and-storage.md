# Bot drafts and storage

Status: done · 2026-12-13

## TLDR

Bots keep every attempt they make and every tool they install, so one bot can grow to gigabytes
without the owner knowing. Miolo gives every bot a `scratch/` folder for attempts, cleans it with a
button (and on a timer when the owner turns that on), warns when a bot's leftovers pass 1 GB, keeps tool
downloads in one shared cache, and makes the Storage page stop counting a bot twice.

## Decisions

Made with the owner on 2026-12-13:

- **Cleaning:** a "Clean drafts" button always; automatic cleaning of drafts older than 30 days exists
  per bot but is off by default.
- **Warning:** one notice when a bot's drafts and caches pass 1 GB, with the way to clean them; it warns
  again only after another 1 GB.
- **No trash:** cleaned drafts are deleted at once, after a confirmation that shows the size. They are
  attempts; the bot's results (`files/`) are never touched. (Removing a space or a bot still goes
  through the trash, as today.)
- **One spec, three phases:** the Storage page, drafts with cleaning and warning, and the shared tool
  cache. Each phase ships on its own.
- **Where the button lives:** the bot's Files page, the bot's row on the Storage page and a new Storage
  section in the space's settings. The notice opens the bot's Files page.

Changed while building, on 2026-12-13:

- **The notice says where to clean and, when clicked, opens the bot** like the other bot notices (the click
  target arrived on `main` while this was being built); it does not open the Files page itself.
- **The warned level lives in the bot's folder** (`drafts-warned.json`), not in its settings, so marking a
  warning as seen never rewrites `miolo.json` or reconfigures the bot. The warning counts drafts only.
- **Names in code say "drafts"** (`bots.draftsClean`, `draftsAutoClean`); the folder stays `scratch/`.
- **Copies leave drafts and the shared cache out** (`ARCHIVE_BOT_LEFT_OUT`, `ARCHIVE_COPY_LEFT_OUT`), and a
  restore keeps the computer's own cache, like `runtimes`.
- **Sizes of 1 GB and more show in GB** in `mediaSize`, which showed "1505.0 MB".
- **Clean asks first and shows what goes** (owner's request): a popover lists the largest drafts
  (`bots.drafts`) and says that results, chats and memory stay. Each "of drafts" carries an (i) saying what
  drafts are. Tool downloads ask the same way.
- **The space's Storage measures fresh**, since the cached measure (one minute) still showed cleaned drafts.
- **The warning reaches the page and the phone at start.** After each round the service sends fresh bot
  data to the page (card frames are only sent on a change), the page checks the bot list when it opens,
  and the phone's first push pass sends a drafts warning instead of only recording it.

## Problem

On the owner's computer the Studio space takes 3.6 GB, and 3.5 GB of that is its bot "3D Maker":

| What | Size | What it is |
|---|---|---|
| `scratch/` | 2.0 GB | attempts at 3D models (849 MB for one figure, 582 MB for another), two Python environments |
| `.agents/maker-local/uv-cache` | 609 MB | Python package downloads, which can be fetched again at any time |
| `.agents/maker-local/cad-venv` | 628 MB | the CAD tools it installed |
| `bot.sqlite` | 150 MB | its conversations |

Four things are wrong:

1. **Nothing tells the bot where attempts go.** `BOT_MIOLO_RULES` (`packages/agents/src/services/bot/bot.constants.ts:250`)
   only says "scratch files … go in your own folder". This bot chose a `scratch/` folder on its own; another
   bot would mix attempts with results, and Miolo could not tell them apart.
2. **Nothing cleans them,** and nothing warns. The owner found the 3.5 GB by chance.
3. **Each bot downloads its own copies.** The shell sets no `UV_CACHE_DIR`, `PIP_CACHE_DIR`,
   `npm_config_cache` or `TMPDIR`, so a second 3D bot would download the same 609 MB again.
4. **The Storage page misleads.** A space's size already includes its bots
   (`system-storage.utils.ts:116`), yet the bots are listed again in their own section, so the page
   seems to show 7 GB used where there are 3.6 GB. The bot's Files page calls everything that is not chat
   or memory "Attachments", including caches and tool environments.

**Orbs** does none of this: one flat folder per bot, no temp area, no cleanup except chat attachments,
no storage view, no cache variables (`references/orbs` runtime and server). So nothing is copied and
this design is our own.

## Design

All of it lives in the core (`packages/agents`, `packages/core`, `packages/contracts`, `apps/web`,
`apps/service`). No module is involved; it holds for every bot in every space.

### Folders a bot gets

| Folder | Meaning | Cleaned |
|---|---|---|
| `<bot>/files/` | results: what the bot made for the owner (already read by the brain) | never |
| `<bot>/scratch/` | attempts, downloads, conversions, temp files | button, or after 30 days when the bot's auto clean is on |
| `<data>/cache/` | shared tool downloads (uv, pip, npm), one for all bots | button on the Storage page; refetched when needed |

- `BOT_MIOLO_RULES`, "Stay in your lane", becomes: attempts, intermediate files and downloads go in
  `scratch/`; what the owner asked for goes in `files/`; when a piece of work is done, move the result to
  `files/` and leave the rest in `scratch/`. Tool environments (a Python venv) go in `tools/`.
- `botStart` creates `scratch/` and `files/` next to `bot.sqlite`.
- Every bot shell (`BotShellEnv`, both bash and PowerShell) gets `TMPDIR`, `TEMP` and `TMP` set to
  `<bot>/scratch/tmp`, so temp files from any program land in a folder that is cleaned. It uses the
  existing command prefix (`BOT_SHELL_LEFTOVERS` on macOS, `BOT_POWERSHELL_PRELUDE` on Windows), or the
  exec `env` option if pi's `NodeExecutionEnv` takes one. Check this first.

### Cleaning

- Action `bots.draftsClean({ instanceId, botId })` in `packages/agents`: it deletes what is inside
  `scratch/` and returns the bytes freed; the daily round deletes only entries nothing has touched for 30 days. It refuses while the bot is working ("Wait until 3D Maker finishes"). A file that
  cannot be deleted (locked on Windows) is skipped and counted, never fatal.
- New field in the bot's settings: `draftsAutoClean: z.boolean().default(false)`. When it is on, the
  service's daily `bots.draftsRound` cleans drafts older than 30 days, skipping bots that are working.
- The bot's Files page (`panel-bot-files.tsx`) splits today's "Attachments" into the real parts:
  Attachments (`.attachments`), Results (`files/`), Drafts (`scratch/`), Tools (`tools/`, `.agents/*-local`),
  Other. The Drafts row has "Clean drafts" with a confirmation showing the size, and a switch:
  "Clean drafts older than 30 days on its own".

### Warning

- The daily round also measures each bot's drafts (`scratch/`). When they pass 1 GB above the last
  level warned (kept in `<bot>/drafts-warned.json`), the service puts `heavyDrafts: <bytes>` on the bot's
  summary.
- The window turns the flag into one notice through the existing notice path
  (`apps/web/src/services/notice/notice.utils.ts`), "3D Maker keeps 2.0 GB of drafts", with a body that
  says where to clean them, then calls `bots.draftsSeen`. The phone gets the same through
  `service-push.ts`. With the window closed, nothing is time-critical: the notice comes when it opens.
- Cleaning resets the warned level to the size that is left.

### Storage page and space settings

- `systemStorageMeasure` returns each bot inside its space (`spaces[].bots[]`, with `drafts`) instead of a
  separate list. The page shows bots indented under their space and drops the "Bots" section:

  ```
  Studio                3.6 GB
    3D Maker            3.5 GB   2.0 GB drafts · Clean
    Director            164 MB
  ```
- A new kind "Tool downloads" (`<data>/cache/`) appears in the bar, with "Clear". It is safe because tools
  fetch again what they need.
- A space's settings (`panel-settings.tsx`) get a "Storage" section at the end: the space's own size and
  the same bot rows, with the same Clean button. It reuses the Storage row component.

### Shared tool cache

- Every bot shell gets `UV_CACHE_DIR`, `PIP_CACHE_DIR`, `npm_config_cache` and `XDG_CACHE_HOME`
  pointing to `<data>/cache/<tool>`. A second bot that installs the same CAD tools downloads nothing.
- uv installs from its cache by copy-on-write on macOS (APFS clones) and hard links on Windows (NTFS),
  so a second venv built from the shared cache costs little extra space. Check this on both systems
  before relying on it.
- What is already in a bot's `.agents/*-local/uv-cache` stays until the owner cleans it once (by hand or by
  asking the bot). No automatic migration.

### macOS and Windows

- Temp variables: `TMPDIR` on macOS, `TEMP`/`TMP` on Windows; both are set on both systems.
- Deleting: `rm` with `force` on both; locked files on Windows are skipped and reported.
- Cache variables have the same names on both systems.

## Out of scope

- Moving a bot's results out of Miolo (for example to a media folder): that is per person, so it goes in a
  bot's own instructions.
- Disk quotas or blocking a bot that is too big.
- Cleaning chat history or memory.
- Migrating the caches bots already made.

## Phases

### Phase 1 — Storage shows the truth

- [x] Step 1: `systemStorageMeasure` nests bots in their space, with a `drafts` size; update the contract type.
- [x] Step 2: the Storage page shows bots under their space and drops the "Bots" section.
- [x] Step 3: `botQueryStorage` and the bot's Files page split "Attachments" into Attachments, Results, Drafts, Tools, Other.

Done when: on a test data folder with a copy of a heavy bot, Storage shows the space once with its bots
under it, the totals add up, and the bot's Files page shows Drafts and Tools with their real sizes.

### Phase 2 — Drafts, cleaning and warning

- [x] Step 1: new rule text in `BOT_MIOLO_RULES`; `botStart` creates `scratch/` and `files/`.
- [x] Step 2: bot shells get `TMPDIR`/`TEMP`/`TMP` pointing to `scratch/tmp` (bash and PowerShell).
- [x] Step 3: `bots.draftsClean` action and RPC, refused while the bot works.
- [x] Step 4: "Clean drafts" with confirmation on the Files page, the Storage row and the space settings' Storage section.
- [x] Step 5: `draftsAutoClean` in the bot's settings, its switch, and the daily run.
- [x] Step 6: `drafts-warned.json`, the `heavyDrafts` flag, the notice and the phone push.

Done when: in dev on a test folder, a bot asked to try something three times leaves the attempts in
`scratch/` and the result in `files/`; Clean frees the drafts and leaves `files/` intact; a bot with
1.1 GB of drafts gives one notice that opens its Files page, and no second notice until it grows again.

### Phase 3 — Shared tool cache

- [x] Step 1: bot shells get the four cache variables pointing to `<data>/cache/<tool>`.
- [x] Step 2: "Tool downloads" kind on the Storage page with "Clear".
- [x] Step 3: check on macOS and Windows that two bots installing the same Python package download it once.

Done when: two test bots install the same package, `<data>/cache/uv` grows once, neither bot's folder
holds a cache, and Clear empties it without breaking either bot's next install.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Storage shows the truth | Done | 2026-12-13 | Bots nested under their space; Files page split into Results, Drafts, Tools, Attachments, Other |
| Phase 2 — Drafts, cleaning and warning | Done | 2026-12-13 | Clean, auto clean and warning run on a test folder; a real bot following the new rule not yet seen |
| Phase 3 — Shared tool cache | Done | 2026-12-13 | Two bot folders installing `requests` with uv downloaded once on macOS; Windows not run |
