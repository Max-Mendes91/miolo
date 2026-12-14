# Changelog

Changes people who use Miolo will notice, newest first.

## 0.1.61

- **Instructions for every bot.** Settings has a new Bots tab with one text that all your bots read before
  their own instructions: what to call you, the language to write in, how dates look, how your bots split
  the work. Write it once instead of in each bot. A bot's own instructions win when they disagree, and each
  bot can stop reading it from its Instructions page. Bots no longer save what that text already says as
  memories.

## 0.1.60

- **Usage for every model you connect.** The home bar now shows every connected provider, not only Claude
  and ChatGPT sign-ins. Subscriptions keep their 5-hour and weekly rings. Any other provider shows its logo;
  click it to see what your bots spent with it in the last 30 days, and the balance left for OpenRouter,
  DeepSeek, Moonshot and Vercel AI Gateway. "All usage" lists them all.
- **GPT-6.3 Astra.** OpenAI's new model can be picked with a ChatGPT sign-in or an OpenAI API key.

## 0.1.59

- **Bots keep their drafts apart.** What a bot makes on the way (attempts, downloads, temporary files) now
  goes in its drafts, apart from its results. Settings, Storage lists each bot under its space with its
  drafts; clean them there, in the space's settings or on the bot's Files page, after a check that shows
  what goes and what stays. A bot can also clean, once a day, drafts nothing has touched for 30 days
  (off by default).
- **A notice when a bot gets heavy.** Each time a bot's drafts grow by another GB, Miolo tells you once,
  on the computer and on the phone.
- **Tool downloads are shared.** Bots that install Python or Node packages share one download cache
  instead of each keeping its own copy; Storage shows it with a Clear button. Copies of your Miolo leave
  drafts and that cache out.

## 0.1.58

- **A new chat for each workflow run.** A bot box in a workflow can work in "New chat each run": every run
  opens a new tab in that bot, named after the workflow and the time, and does the task there, so each run
  starts clean. The same bot in several boxes of one run shares that tab. Workflows you already have keep
  working in Main.
- **Point a bot at a chat with @.** In a bot's chat, @ now lists that bot's chats and threads next to the
  bots, and @Rui/ lists Rui's. Pick one, then ask "sum up @Holiday trip" or "answer @Rui/Smoke check": the
  bot knows which chat you mean. It can read its own chats but not write in them.

## 0.1.57

- **Choose what a bot keeps when you close a chat.** Closing a conversation tab, or starting Main over,
  now shows what the bot would remember from it (added, edited with the old text, removed), each with
  a tick. Save and close keeps only what is ticked; Close without saving keeps nothing. A chat with
  nothing new says so.
- **A setting for it.** Settings, AI, "When you close a chat": Ask me (the default), Save on its own,
  or Don't save. Bots with Learn on its own off still never save.

## 0.1.56

- **Quit Miolo from its icon.** A Miolo icon in the menu bar (macOS) and the system tray (Windows) opens
  Miolo or quits it, and Quit also stops Miolo's background service. On Windows, opening Miolo again
  brings back the window you already have instead of starting another copy.
- **Messages survive a dropped connection.** When the line to Miolo drops, on the phone or a weak
  network, a message you sent goes again once the line is back, and only once, instead of failing with
  "WebSocket closed". The chat says it is reconnecting and only says Miolo cannot be reached after 15 s.
- **Better on the phone.** Bot-to-bot threads keep their titles readable, videos and audio sent in a
  chat play, and other files download.
- **Larger text on question cards**, on by default; turn it off in Settings, General.
- **Your answer resets the bot-to-bot limit.** Bots handing work to each other stop after three; when
  you answer one of them, the count starts again.
- **Clicking a bot's notice on macOS opens its chat.** The welcome now says which access level your
  first bot starts on, and when a bot updates the same artifact in one reply only the latest card shows.
- **Security updates** to several dependencies.

## 0.1.55

- **A new welcome.** Hello now comes with one guide bot instead of four. A new step sets up Jev, the
  safety checker behind Auto access, with sign-in right there; skip it and your first bot asks before
  each change. The bot step asks only for a name and a colour, "Use an API key…" lists every provider,
  and "Browse spaces" is marked Soon.
- **Jev rules per bot.** A bot on Auto can have its own "Allow automatically" and "Ask first" rules, on
  top of the shared ones in Settings, AI.
- **The browser has a right-click menu and find in page** (⌘F, Ctrl+F on Windows), like a normal browser.
- **A star on the home bar.** It opens two ways to support Miolo: a star on GitHub or a coffee.

## 0.1.54

- **Updates now come from Miolo's public repository** (github.com/migsilva89/miolo). Nothing to do: this
  version moves there by itself, and every later version arrives from there.
- **Connect GitHub with a short code.** Miolo shows a code, copies it and opens GitHub; paste it and allow.
  A bot already connected to GitHub stays connected.
- **See what an update brings before you restart.** The update pill on the home bar has a "What's new" link
  that lists the new version's changes, and every version you skipped.
- **A safer whiteboard.** Excalidraw 0.18.1 closes a hole where a Mermaid diagram's labels could run a script.

## 0.1.53

- **Conversation tabs can be dragged into any order.** Drop a tab on another to move it there; a faint
  line shows where it will land. The order survives a restart, and new conversations go to the end.
- **OpenRouter shows up in Auto access as soon as you connect it.** Before, Settings had to be closed
  and reopened.

## 0.1.52

- **Notes.** A Notes button on the home screen opens your own notes, written by hand with no model:
  groups, search, pins, Recently Deleted, images, and formatting as you type. Option+Shift+N
  (Alt+Shift+N on Windows) opens a quick-note bar above any app. Bots can search and read notes;
  letting a bot add one is a switch per bot, off by default.
- **A new Auto access level.** A bot on Auto asks Jev, a safety checker, about each write it would
  otherwise ask you about, and goes ahead only when Jev is at least 90% sure it is safe and what you
  asked for. Bots, spaces, system commands, the terminal and Miolo's data folder always ask you. Choose
  where Jev comes from and write your own "Allow automatically" and "Ask first" rules in Settings, AI.
- **A usage board** shows what Miolo and each bot have used.
- **Bots can take a picture of their own browser tab** and show it in the chat (macOS for now).
- **A bot can read another bot's conversation without waking it**, when you name it in the chat as
  `<Bot>/t-<n>`. Before, it had to ask the other bot, which cost a model call and gave only a summary.
- **Model errors are short.** A failed reply showed the provider's whole error, with a stack trace and
  paths on your computer; now the chat shows one readable sentence.
- **Miolo opens at once on the phone.** It used to show a white screen while the computer was slow to
  answer. The page is much smaller and kept on the phone, and says "Reconnecting to your computer…"
  until the computer answers.
- **Remove works for every custom module**, including ones a bot made or that were added from a folder,
  and warns first when it will delete the module's folder.
- **The video reader is sturdier.** It keeps what it already read when a step fails or time runs out,
  and tries the next caption track.

## 0.1.51

- **A thread's menu opens where you right-click it.** It used to land far down and to the right, and
  long thread names were cut off.

## 0.1.50

- **A space that stops answering starts again on its own.** Miolo stopped such a space and left it broken
  until it was reloaded by hand, and reopening the window did not help, because the service kept running.
  Now it starts again after ten seconds, up to three times in half an hour, and each stop is written to
  `logs/modules.jsonl` in the data folder with the time and the computer's load.

## 0.1.49

- **Bots can use their stored secrets over HTTPS again.** The app carried Bun 1.4.0, with which the secret
  proxy answered a bot's HTTPS request and then never finished it. Miolo now ships Electrobun 2.0.8, which
  carries Bun 1.4.4. Affected macOS and Windows.
- **Miolo no longer fills the disk on macOS.** Chromium copied the whole app into a hidden temporary folder
  at every launch and removed the copy only on a clean exit, so force-quits and crashes left several hundred
  MB each, many GB over a few days. The copy is now turned off, and leftover copies are deleted when Miolo
  starts.
