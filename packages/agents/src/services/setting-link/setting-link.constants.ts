import type { BotSettingPage } from '@miolo/contracts';

export const SETTING_LINK_TOOL = 'settings_link';

export const SETTING_LINK_PAGES = {
  face: { title: 'Look', about: 'the bot\'s name, face and colour' },
  model: { title: 'Model', about: 'which AI model it uses and how hard it thinks' },
  backup: { title: 'Backup model', about: 'the model it falls back to when the main one fails' },
  instructions: { title: 'Instructions', about: 'its standing instructions, the owner\'s lasting rules, and whether it reads the instructions for every bot' },
  memories: { title: 'Memories', about: 'what it remembers about the owner, and the skills it learned' },
  skills: { title: 'Skills', about: 'which shared skills it may use' },
  spaces: { title: 'Spaces it looks after', about: 'other spaces this bot manages' },
  routines: { title: 'Routines', about: 'its scheduled jobs' },
  todos: { title: 'Todos', about: 'its todo list' },
  activity: { title: 'Activity', about: 'what it did recently' },
  keys: { title: 'Keys', about: 'the secrets and keys it may use, and where each may be sent' },
  files: { title: 'Files', about: 'the space its folder uses, chats and attachments' },
  usage: { title: 'Usage', about: 'tokens and money spent' },
  permissions: { title: 'Permissions', about: 'access level, browser, artifacts, memory, learning, plan before long tasks' },
  advanced: { title: 'Advanced', about: 'what happens when a message arrives while it works, a new chat, deleting history' },
  servers: { title: 'MCP servers', about: 'outside tool servers it may use' },
} satisfies Record<BotSettingPage, { title: string; about: string }>;
