import { z } from 'zod';
import { accountQuestion } from './account.types';
import { instancePlace } from './instance-place.types';
import { judgeRules } from './judge.types';
import { memoryChange } from './memory.types';
import { routineList } from './routine.types';

export const BOT_BODIES = ['circle', 'pebble', 'squircle', 'capsule', 'triangle', 'hexagon', 'cloud', 'droplet'] as const;

export const BOT_BACKDROPS = ['none', 'aurora', 'dots', 'grid', 'lines', 'glow', 'dusk'] as const;

export const BOT_COLORS = ['turquoise', 'amber', 'red', 'blue', 'violet', 'green', 'orange', 'pink', 'grey', 'cream'] as const;

export const BOT_THINKING = ['off', 'low', 'medium', 'high'] as const;

export const BOT_QUESTION_ANSWER = { chose: 'The owner chose: ', wrote: 'The owner wrote: ' } as const;

export const BOT_IMAGE_SOURCES = ['openai-codex', 'xai', 'openrouter', 'openai', 'google'] as const;

export const BOT_PERMISSIONS = ['read-only', 'ask', 'auto', 'full', 'bypass'] as const;

export const BOT_GIVEN_PERMISSIONS = ['read-only', 'ask', 'auto', 'full'] as const;

export const BOT_NEW_PERMISSION = 'full';

export const BOT_WHEN_BUSY = ['followUp', 'steer', 'interrupt'] as const;

export const BOT_INHERIT = ['skills', 'agentsFile', 'mcp', 'plugins'] as const;

export const BOT_NO_SPACE = '~';

export const BOT_GLOBAL_INSTRUCTIONS_MAX = 4096;

export const BOT_MAIN_CONVERSATION_ID = 1;

export const BOT_SKILL_LEARNING = ['off', 'ask', 'auto'] as const;

export const BOT_MODULE_SCOPES = ['off', 'own', 'all'] as const;

export const BOT_LEARNED_SKILLS_MAX = 10;

export const BOT_SETTING_PAGES = ['face', 'model', 'backup', 'instructions', 'memories', 'skills', 'spaces', 'routines', 'todos', 'activity', 'keys', 'files', 'usage', 'permissions', 'advanced', 'servers'] as const;

export const botSkill = z.object({
  name: z.string(),
  description: z.string(),
  path: z.string(),
});

export const botSkillList = z.array(botSkill);

export const BOT_SKILL_SOURCES = ['bot', 'learned', 'computer', 'miolo'] as const;

export const BOT_SKILLS_ALWAYS: readonly string[] = ['miolo-bots'];

export const botSkillEntry = z.object({
  name: z.string(),
  description: z.string(),
  path: z.string(),
  source: z.enum(BOT_SKILL_SOURCES),
  isEditable: z.boolean(),
  isActive: z.boolean(),
  instructions: z.string().nullable(),
});

export const botSkillCatalog = z.array(botSkillEntry);

export const botSettingLink = z.object({
  setting: z.enum(BOT_SETTING_PAGES),
  title: z.string(),
});

export const botLearnedSkill = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  updatedAt: z.number(),
  hasPrevious: z.boolean(),
});

export const botLearnedSkillList = z.object({
  skills: z.array(botLearnedSkill),
  limit: z.number(),
});

export const botSkillNote = z.object({
  id: z.string(),
  action: z.enum(['create', 'update']),
  name: z.string(),
  slug: z.string(),
  lesson: z.string(),
  state: z.enum(['pending', 'writing', 'saved', 'failed']),
  failure: z.string().nullable(),
});

export const botFace = z.object({
  body: z.enum(BOT_BODIES),
  color: z.enum(BOT_COLORS),
});

export const botVoice = z.object({
  id: z.string().max(64).nullable(),
  speaks: z.boolean(),
});

export const botModel = z.object({
  provider: z.string().min(1),
  id: z.string().min(1),
});

export const botSummary = z.object({
  id: z.string(),
  name: z.string(),
  face: botFace,
  backdrop: z.enum(BOT_BACKDROPS),
  voice: botVoice,
  on: z.boolean(),
  busy: z.boolean(),
  asking: z.boolean(),
  askingConversationId: z.number().nullable(),
  answeredAt: z.number().nullable(),
  spaces: z.array(z.string()),
  managesSpaces: z.boolean(),
  alwaysNotify: z.boolean(),
  heavyDrafts: z.number().int().nonnegative().nullable(),
  place: instancePlace.nullable(),
});

export const botAttachment = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(255),
  mediaType: z.string().min(1),
  size: z.number().int().nonnegative().max(10 * 1024 * 1024),
});

export const botAttachmentUpload = botAttachment.pick({ name: true }).extend({
  mediaType: z.string().min(1).max(255),
  data: z.string().min(1).max(14 * 1024 * 1024).regex(/^[A-Za-z0-9+/]+={0,2}$/u),
});

export const botAttachmentMessage = z.object({
  text: z.string(),
  attachments: z.array(botAttachment),
});

export const botJudged = z.object({
  probability: z.number().min(0).max(1).nullable(),
  askFirst: z.number().min(0).max(1).nullable().default(null),
  ms: z.number().nonnegative(),
  isAllowed: z.boolean(),
});

export const botToolCall = z.object({
  id: z.string(),
  name: z.string(),
  input: z.string(),
  status: z.enum(['running', 'done', 'failed']),
  output: z.string().nullable(),
  judged: botJudged.optional(),
});

export const botMessagePart = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('failure'), text: z.string() }),
  z.object({ type: z.literal('tool'), tool: botToolCall }),
]);

export const botTalkSide = z.object({
  instanceId: z.string(),
  botId: z.string(),
  name: z.string(),
});

export const botMessageTalk = z.object({
  deliveryId: z.string(),
  conversationId: z.number().int().positive(),
  from: botTalkSide,
  to: botTalkSide,
  asked: z.string(),
  answer: z.string().nullable(),
  threadName: z.string().nullable(),
});

export const botMessage = z.object({
  id: z.string(),
  entryId: z.number(),
  role: z.enum(['user', 'assistant']),
  at: z.number(),
  endedAt: z.number(),
  reactions: z.array(z.string()),
  pinned: z.boolean(),
  attachments: z.array(botAttachment),
  from: z.string().nullable(),
  talk: botMessageTalk.optional(),
  parts: z.array(botMessagePart),
  thinking: z.string(),
  usage: z.object({
    model: z.string(),
    tokens: z.number(),
    cached: z.number().default(0),
    cost: z.number(),
  }).nullable(),
});

export const botSecretRule = z.object({
  name: z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/u),
  hosts: z.array(z.string().trim().min(1).max(253)).min(1).max(10),
});

export const botTakeover = z.object({
  tab: z.string(),
  host: z.string(),
});

export const botQuestion = z.object({
  id: z.number(),
  text: z.string(),
  secret: botSecretRule.nullable(),
  kind: z.enum(['approval', 'question', 'secret', 'takeover', 'account']),
  choices: z.array(z.string()),
  isMultiSelect: z.boolean(),
  canAlways: z.boolean(),
  takeover: botTakeover.optional(),
  account: accountQuestion.optional(),
});

export const BOT_WAIT_KINDS = ['subagent', 'routine'] as const;

export const botWait = z.object({
  id: z.string(),
  kind: z.union([botQuestion.shape.kind, z.enum(BOT_WAIT_KINDS)]),
  label: z.string(),
  since: z.number(),
  canCancel: z.boolean(),
});

export const botWaitList = z.array(botWait);

export const botTalk = z.object({
  deliveryId: z.string(),
  from: botTalkSide,
  to: botTalkSide,
  conversationId: z.number().int().positive(),
  threadName: z.string().nullable(),
  kind: z.enum(['ask', 'send']),
  state: z.enum(['waiting', 'answering', 'done', 'failed']),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
});

export const botTalkList = z.array(botTalk);

export const botTalkStopInput = z.object({ deliveryId: z.string().min(1).max(300) });

export const botQueued = z.object({
  id: z.number(),
  text: z.string(),
  mode: z.enum(['followUp', 'steer']),
});

export const botBackground = z.object({
  id: z.string(),
  command: z.string(),
  startedAt: z.number(),
  deadline: z.number(),
});

export const botChat = z.object({
  busy: z.boolean(),
  writing: z.string().nullable(),
  thinking: z.string().nullable(),
  drafting: z.object({
    tool: z.string(),
    path: z.string().nullable(),
    lines: z.number().int().nonnegative(),
  }).nullable().default(null),
  messages: z.array(botMessage),
  question: botQuestion.nullable(),
  queued: z.array(botQueued),
  background: z.array(botBackground).default([]),
  sessionStart: z.number().nullable(),
  summaryStart: z.number().nullable(),
  summaryText: z.string().nullable(),
  compacting: z.boolean(),
  compactFailure: z.string().nullable(),
  memoryNotes: z.array(z.object({
    afterEntryId: z.number(),
    changes: z.array(memoryChange),
  })),
  skillNote: botSkillNote.nullable(),
  context: z.object({ usedTokens: z.number(), windowTokens: z.number() }).nullable(),
});

export const botTarget = z.object({
  instanceId: z.string(),
  botId: z.string(),
  conversationId: z.number().int().positive().optional(),
});

export const botTalkTarget = z.object({
  instanceId: z.string(),
  botId: z.string(),
  conversationId: z.number().int().positive().optional(),
  fromInstanceId: z.string().optional(),
  fromBotId: z.string().optional(),
}).refine((target) => target.conversationId !== undefined || (target.fromInstanceId !== undefined && target.fromBotId !== undefined));

export const botConversation = z.object({
  id: z.number(),
  name: z.string(),
  isRoot: z.boolean(),
  parentId: z.number().nullable(),
  createdAt: z.number(),
  busy: z.boolean(),
  openTodos: z.number().int().default(0),
  thread: z.object({ other: botTalkSide }).nullable().default(null),
});

export const botThread = z.object({
  conversationId: z.number().int().positive(),
  name: z.string(),
  side: z.enum(['sent', 'received']),
  self: botTalkSide,
  other: botTalkSide,
  lastAt: z.number(),
  busy: z.boolean(),
  archived: z.boolean(),
});

export const botThreadList = z.array(botThread);

export const botConversationList = z.array(botConversation);

export const botNewConversationInput = botTarget.extend({ name: z.string().trim().min(1).max(80).optional() });

export const botForkInput = botTarget.extend({ entryId: z.number().int().positive() });

export const botCloseMemoryChoice = z.union([
  z.literal('skip'),
  z.object({ reviewId: z.string().max(100), keep: z.array(z.number().int().nonnegative()).max(40) }),
]);

export const botCloseReview = z.object({
  status: z.enum(['nothing', 'failed', 'ready', 'auto', 'off']),
  reviewId: z.string().nullable(),
  changes: z.array(memoryChange),
});

export const botDeleteConversationInput = botTarget.extend({ conversationId: z.number().int().positive(), memory: botCloseMemoryChoice.optional() });

export const botThreadTarget = botTarget.extend({ conversationId: z.number().int().positive() });

export const botThreadRenameInput = botThreadTarget.extend({ name: z.string().trim().min(1).max(80) });

export const botRenameConversationInput = botTarget.extend({
  conversationId: z.number().int().positive(),
  name: z.string().trim().min(1).max(80),
});

export const botMoveConversationsInput = botTarget.extend({
  order: z.array(z.number().int().positive()).max(500),
});

export const botQueueInput = botTarget.extend({
  submissionId: z.number().int(),
  action: z.enum(['now', 'remove']),
});

export const botPlaceInput = botTarget.extend({ place: instancePlace });

export const botWaitInput = botTarget.extend({ waitId: z.string().min(1).max(200) });

export const botBackgroundStopInput = botTarget.extend({ id: z.string().min(1).max(40) });

export const botSubagent = z.object({
  name: z.string(),
  busy: z.boolean(),
});

export const botSubagentList = z.array(botSubagent);

export const BOT_COMMANDS = ['compact', 'reset', 'retry', 'cancel'] as const;

export const botCommandInput = botTarget.extend({
  command: z.enum(BOT_COMMANDS),
  note: z.string().trim().max(2_000).default(''),
  memory: botCloseMemoryChoice.optional(),
});

export const botSearchInput = z.object({ query: z.string().trim().min(2).max(200) });

export const botSearchHit = z.object({
  instanceId: z.string(),
  botId: z.string(),
  botName: z.string(),
  entryId: z.number(),
  at: z.number(),
  role: z.enum(['user', 'assistant']),
  excerpt: z.string(),
});

export const botSearchHits = z.array(botSearchHit);

export const botOverviewBot = z.object({
  instanceId: z.string(),
  botId: z.string(),
  lastLine: z.string().nullable(),
  lastAt: z.number().nullable(),
});

export const botOverview = z.object({
  bots: z.array(botOverviewBot),
  routines: routineList,
});

export const botSubagentInput = botTarget.extend({ name: z.string().min(1).max(64) });

export const botSendInput = botTarget.extend({
  text: z.string().max(40_000),
  hint: z.string().max(2_000).default(''),
  attachments: z.array(botAttachmentUpload).max(4).default([]),
  requestId: z.string().max(100).optional(),
}).refine((input) => input.text.trim().length > 0 || input.attachments.length > 0, {
  message: 'Write a message or attach a file.',
  path: ['text'],
});

export const botAttachmentTarget = botTarget.extend({ attachmentId: z.uuid() });
export const botAttachmentData = botAttachment.extend({ data: z.string() });

export const botAnswerInput = botTarget.extend({
  questionId: z.number().int(),
  answer: z.enum(['yes', 'no', 'always']),
});

export const botQuestionReplyInput = botTarget.extend({
  questionId: z.number().int(),
  choices: z.array(z.string().trim().min(1).max(200)).max(20),
  other: z.string().trim().min(1).max(2_000).nullable().default(null),
});

export const botLearnSkillInput = botTarget.extend({
  action: z.enum(['save', 'dismiss', 'close', 'undo', 'delete']),
  slug: z.string().min(1).max(64).nullable().default(null),
});

export const botDeleteMessageInput = botTarget.extend({ entryId: z.number().int().positive() });

export const botPinInput = botTarget.extend({
  entryId: z.number().int().positive(),
  isPinned: z.boolean(),
});

export const botReactionInput = botTarget.extend({
  entryId: z.number().int().positive(),
  emoji: z.string().min(1).max(64),
  isPresent: z.boolean(),
});

export const botChangeResult = z.void();

export const BOT_COMPUTER_PANES = ['accessibility', 'screen'] as const;

export const botComputerStatus = z.object({
  state: z.enum(['off', 'starting', 'ready', 'missing', 'failed']),
  missing: z.array(z.enum(BOT_COMPUTER_PANES)),
  reason: z.string().nullable(),
});

export const botComputerSettingsInput = botTarget.extend({ pane: z.enum(BOT_COMPUTER_PANES) });

export const botSkillSaveInput = botTarget.extend({
  path: z.string().max(4_000).nullable(),
  name: z.string().trim().min(1).max(64),
  description: z.string().trim().min(1).max(1_024),
  instructions: z.string().trim().min(1).max(12_000),
});

export const botSkillSaveResult = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('saved'),
    name: z.string(),
    path: z.string(),
  }),
  z.object({ kind: z.literal('refused'), reason: z.string() }),
]);

export const botSkillDeleteInput = botTarget.extend({ path: z.string().min(1).max(4_000) });

export const botTraceInput = botTarget.extend({
  from: z.number().int().nonnegative(),
  to: z.number().int().nonnegative(),
});

export const botTraceStep = z.object({
  kind: z.enum(['model', 'tool']),
  label: z.string(),
  toolId: z.string().nullable(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  status: z.enum(['running', 'done', 'failed']),
  tokens: z.number().nullable(),
  cost: z.number().nullable(),
});

export const botTrace = z.object({ steps: z.array(botTraceStep) });

export const botStorage = z.object({
  chatHistory: z.number().int().nonnegative(),
  attachments: z.number().int().nonnegative(),
  results: z.number().int().nonnegative(),
  drafts: z.number().int().nonnegative(),
  tools: z.number().int().nonnegative(),
  other: z.number().int().nonnegative(),
  artifacts: z.number().int().nonnegative(),
  memory: z.number().int().nonnegative(),
  chats: z.array(z.object({
    name: z.string(),
    size: z.number().int().nonnegative(),
    at: z.number().nullable(),
  })),
});

export const botDrafts = z.object({ largest: z.array(z.object({ name: z.string(), size: z.number().int().nonnegative() })) });

export const botSettings = z.object({
  on: z.boolean(),
  name: z.string().trim().min(1),
  face: botFace,
  backdrop: z.enum(BOT_BACKDROPS).default('none'),
  voice: botVoice.default({ id: null, speaks: false }),
  images: z.enum(['auto', ...BOT_IMAGE_SOURCES]).default('auto'),
  model: botModel.nullable(),
  fallback: botModel.nullable(),
  thinking: z.enum(BOT_THINKING).nullable(),
  instructions: z.string(),
  globalInstructions: z.boolean().default(true),
  permission: z.enum(BOT_PERMISSIONS).default('ask'),
  whenBusy: z.enum(BOT_WHEN_BUSY).default('followUp'),
  alwaysAllow: z.array(z.string().min(1).max(200)).max(200).default([]),
  judgeRules: judgeRules.catch([]).default([]),
  secrets: z.array(botSecretRule).max(50).default([]),
  inherit: z.array(z.enum(BOT_INHERIT)).max(4).transform((resources) => [...new Set(resources)]).default(['skills', 'mcp', 'plugins']),
  sharedSkills: z.array(z.string().trim().min(1).max(128)).max(500).nullable().default([]),
  sharedMcp: z.array(z.string().trim().min(1).max(128)).max(200).nullable().default(null),
  offSkills: z.array(z.string().trim().min(1).max(128)).max(500).transform((names) => [...new Set(names)]).default([]),
  onSkills: z.array(z.string().trim().min(1).max(128)).max(500).transform((names) => [...new Set(names)]).default([]),
  spaces: z.array(z.string().min(1).max(128)).max(100).transform((ids) => [...new Set(ids)]).default([]),
  managesSpaces: z.boolean().default(false),
  browser: z.boolean().default(true),
  artifacts: z.boolean().default(true),
  buildsModules: z.union([z.enum(BOT_MODULE_SCOPES), z.boolean().transform((isOn) => (isOn ? 'all' : 'off'))]).default('own'),
  computer: z.boolean().default(false),
  chrome: z.boolean().default(false),
  memory: z.boolean().default(true),
  learns: z.boolean().default(true),
  compactAt: z.number().min(0.2).max(0.95).nullable().default(null),
  planFirst: z.boolean().default(false),
  draftsAutoClean: z.boolean().default(false),
  alwaysNotify: z.boolean().default(false),
  skillLearning: z.enum(BOT_SKILL_LEARNING).default('ask'),
  outsideAgents: z.boolean().default(false),
  addsNotes: z.boolean().default(false),
});

export const botCreateInput = z.object({
  instanceId: z.string(),
  values: botSettings,
});

export const botCreateResult = z.object({ botId: z.string() });

export const botSecretAnswer = botTarget.extend({
  questionId: z.number().int(),
  value: z.string().min(1).max(8192).nullable(),
  scope: z.enum(['space', 'bot']),
});

export const botAccountAnswer = botTarget.extend({
  questionId: z.number().int(),
  accountId: z.string().min(1).max(80).nullable(),
});

export const botSecretSave = botTarget.extend({
  ...botSecretRule.shape,
  value: z.string().min(1).max(8192),
  scope: z.enum(['space', 'bot']),
});

export const botSecretSeen = botSecretRule.extend({ scope: z.enum(['space', 'bot']) });

export const botSecretList = z.array(botSecretSeen);

export const botSecretTarget = botTarget.extend({ name: botSecretRule.shape.name });

export const botSettingsInput = botTarget.extend({
  values: botSettings,
});

export const botTurnInput = botTarget.extend({ on: z.boolean() });

export type BotStorage = z.infer<typeof botStorage>;

export type BotDrafts = z.infer<typeof botDrafts>;

export type BotSecretSaveInput = z.infer<typeof botSecretSave>;

export type BotTrace = z.infer<typeof botTrace>;

export type BotTraceStep = z.infer<typeof botTraceStep>;

export type BotFace = z.infer<typeof botFace>;

export type BotModel = z.infer<typeof botModel>;

export type BotThinking = (typeof BOT_THINKING)[number];

export type BotImageSource = (typeof BOT_IMAGE_SOURCES)[number];

export type BotImages = BotSettings['images'];

export type BotPermission = (typeof BOT_PERMISSIONS)[number];

export type BotGivenPermission = (typeof BOT_GIVEN_PERMISSIONS)[number];

export type BotSkill = z.infer<typeof botSkill>;

export type BotSkillEntry = z.infer<typeof botSkillEntry>;

export type BotComputerStatus = z.infer<typeof botComputerStatus>;

export type BotComputerSettingsInput = z.infer<typeof botComputerSettingsInput>;

export type BotSkillSaveInput = z.infer<typeof botSkillSaveInput>;

export type BotSkillSaveResult = z.infer<typeof botSkillSaveResult>;

export type BotSkillDeleteInput = z.infer<typeof botSkillDeleteInput>;

export type BotSummary = z.infer<typeof botSummary>;

export type BotMessage = z.infer<typeof botMessage>;
export type BotMessagePart = z.infer<typeof botMessagePart>;

export type BotJudged = z.infer<typeof botJudged>;
export type BotToolCall = z.infer<typeof botToolCall>;
export type BotAttachment = z.infer<typeof botAttachment>;
export type BotAttachmentUpload = z.infer<typeof botAttachmentUpload>;
export type BotAttachmentTarget = z.infer<typeof botAttachmentTarget>;

export type BotChat = z.infer<typeof botChat>;

export type BotQuestion = z.infer<typeof botQuestion>;

export type BotWait = z.infer<typeof botWait>;
export type BotConversation = z.infer<typeof botConversation>;
export type BotThread = z.infer<typeof botThread>;
export type BotThreadTarget = z.infer<typeof botThreadTarget>;
export type BotThreadRenameInput = z.infer<typeof botThreadRenameInput>;
export type BotNewConversationInput = z.infer<typeof botNewConversationInput>;
export type BotForkInput = z.infer<typeof botForkInput>;
export type BotMoveConversationsInput = z.infer<typeof botMoveConversationsInput>;
export type BotRenameConversationInput = z.infer<typeof botRenameConversationInput>;
export type BotDeleteConversationInput = z.infer<typeof botDeleteConversationInput>;
export type BotCloseMemoryChoice = z.infer<typeof botCloseMemoryChoice>;
export type BotCloseReview = z.infer<typeof botCloseReview>;
export type BotWaitInput = z.infer<typeof botWaitInput>;

export type BotAnswerInput = z.infer<typeof botAnswerInput>;
export type BotQuestionReplyInput = z.infer<typeof botQuestionReplyInput>;
export type BotQueueInput = z.infer<typeof botQueueInput>;
export type BotQueued = z.infer<typeof botQueued>;

export type BotBackground = z.infer<typeof botBackground>;

export type BotBackgroundStopInput = z.infer<typeof botBackgroundStopInput>;
export type BotSubagent = z.infer<typeof botSubagent>;
export type BotSearchHit = z.infer<typeof botSearchHit>;
export type BotOverview = z.infer<typeof botOverview>;
export type BotOverviewBot = z.infer<typeof botOverviewBot>;
export type BotCommand = (typeof BOT_COMMANDS)[number];
export type BotSubagentInput = z.infer<typeof botSubagentInput>;
export type BotWhenBusy = (typeof BOT_WHEN_BUSY)[number];
export type BotReactionInput = z.infer<typeof botReactionInput>;
export type BotPinInput = z.infer<typeof botPinInput>;
export type BotDeleteMessageInput = z.infer<typeof botDeleteMessageInput>;
export type BotLearnSkillInput = z.infer<typeof botLearnSkillInput>;
export type BotLearnedSkill = z.infer<typeof botLearnedSkill>;
export type BotLearnedSkillList = z.infer<typeof botLearnedSkillList>;
export type BotSkillNote = z.infer<typeof botSkillNote>;
export type BotSettingPage = (typeof BOT_SETTING_PAGES)[number];
export type BotSettingLink = z.infer<typeof botSettingLink>;
export type BotSkillLearning = (typeof BOT_SKILL_LEARNING)[number];

export type BotModuleScope = (typeof BOT_MODULE_SCOPES)[number];

export type BotTarget = z.infer<typeof botTarget>;
export type BotPlaceInput = z.infer<typeof botPlaceInput>;

export type BotSendInput = z.infer<typeof botSendInput>;

export type BotSettings = z.infer<typeof botSettings>;

export type BotSecretRule = z.infer<typeof botSecretRule>;

export type BotSecretAnswer = z.infer<typeof botSecretAnswer>;

export type BotSecretSeen = z.infer<typeof botSecretSeen>;

export type BotSecretTarget = z.infer<typeof botSecretTarget>;

export type BotCreateInput = z.infer<typeof botCreateInput>;

export type BotSettingsInput = z.infer<typeof botSettingsInput>;

export type BotTalk = z.infer<typeof botTalk>;
export type BotTalkStopInput = z.infer<typeof botTalkStopInput>;
export type BotMessageTalk = z.infer<typeof botMessageTalk>;
export type BotTalkTarget = z.infer<typeof botTalkTarget>;
