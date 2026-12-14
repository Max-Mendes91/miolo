import { z } from 'zod';
import type { AlarmService } from '../services/alarm/alarm.service';
import type { BotMcpService } from '../services/bot-mcp/bot-mcp.service';
import type { BrowserService } from '../services/browser/browser.service';
import type { JudgeService } from '../services/judge/judge.service';
import type { RoutineService } from '../services/routine/routine.service';
import type { SecretProxyService } from '../services/secret-proxy/secret-proxy.service';
import type { TodoService } from '../services/todo/todo.service';
import type { WebSearchService } from '../services/web-search/web-search.service';
import type { BotManage } from './bot-manage.types';
import type { JudgeDocument } from './judge.types';
import type { ModelService } from './model.types';
import type { OutsideDelivery } from './outside.types';
import type { ReactionDocument } from './reaction.types';
import type { SecretProxySeen, SecretProxySource } from './secret-proxy.types';
import type { SpaceManage } from './space-manage.types';
import type { Context } from '@earendil-works/chord/context';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';
import type { TSchema } from 'typebox';

export interface BotTarget {
  instanceId: string;
  botId: string;
  dir: string;
  label: string;
  face: ContractsTypes.BotSummary['face'];
  settings: object;
  spaces: BotSpace[];
  moduleIds: string[];
  spaceTools: string[];
  managesSpaces: boolean;
  browser: boolean;
  images: ContractsTypes.BotImages;
  artifacts: boolean;
  buildsModules: ContractsTypes.BotModuleScope;
  computer: boolean;
  chrome: boolean;
  memory: boolean;
  learns: boolean;
  compactAt: number | null;
  planFirst: boolean;
  draftsAutoClean: boolean;
  skillLearning: ContractsTypes.BotSkillLearning;
  name: string;
  on: boolean;
  model?: ContractsTypes.BotModel;
  backgroundModel?: ContractsTypes.BotModel;
  closeMemory: ContractsTypes.ProviderCloseMemory;
  fallback?: ContractsTypes.BotModel;
  thinking?: ContractsTypes.BotThinking;
  instructions: string;
  globalInstructions: string;
  permission: ContractsTypes.BotPermission;
  whenBusy: ContractsTypes.BotWhenBusy;
  alwaysAllow: string[];
  judgeRules: ContractsTypes.JudgeRule[];
  inherit: (typeof ContractsTypes.BOT_INHERIT)[number][];
  sharedSkills: string[] | null;
  sharedMcp: string[] | null;
  offSkills: string[];
  onSkills: string[];
  tools: BotTool[];
}

export interface BotSpace {
  id: string;
  label: string;
  settings: object;
}

export const botToolArgs = z.record(z.string(), z.json());

export type BotToolArgs = z.infer<typeof botToolArgs>;

export const botCommandArgs = z.object({ command: z.string(), timeout: z.number().optional().catch(undefined) }).catch({ command: '' });

export const botPathArgs = z.object({ path: z.string() }).catch({ path: '' });

export const botDraftsWarned = z.object({ bytes: z.number().int().nonnegative() });

export const botModuleArgs = z.object({ id: z.string() }).catch({ id: '' });
export const botChatDraft = z.object({ path: z.string().optional().catch(undefined), content: z.string().optional().catch(undefined) }).catch({});

const botMade = z.object({ id: z.string().min(1) });

export const botMadeId = z.string().transform((text, ctx) => {
  try {
    return botMade.parse(JSON.parse(text));
  } catch {
    ctx.addIssue({ code: 'custom', message: 'not the id of something made' });

    return z.NEVER;
  }
});

export const botToolPath = z.object({ path: z.string() }).catch({ path: '' });

export const botManageArgs = z
  .object({
    botId: z.string().optional(),
    name: z.string().optional(),
    spaceId: z.string().optional(),
  })
  .catch({});

export interface BotTool {
  name: string;
  description: string;
  parameters: TSchema;
  writes: boolean;
  isOwn: boolean;
  ask: (args: BotToolArgs) => string | Promise<string>;
  run: (args: BotToolArgs) => Promise<BotToolReply>;
}

export const botToolReply = z.union([
  z.string().transform((text) => ({ text, images: [] })),
  z.object({
    text: z.string(),
    images: z.array(z.object({ data: z.string(), mimeType: z.string() })),
  }),
]);

export type BotToolReply = z.input<typeof botToolReply>;

export interface BotChatRun {
  taskId: number;
  first: number | null;
}

export interface BotChatOpen {
  conversation: PiDurableTypes.Conversation;
  stop: () => Promise<void>;
}

export interface BotOpen {
  harness: PiDurableTypes.Harness;
  storage: PiDurableTypes.Storage;
  registry: PiDurableTypes.Registry;
  conversation: PiDurableTypes.Conversation;
  root: PiDurableTypes.Conversation;
  chats: Map<number, Promise<BotChatOpen>>;
  agent: { change: PiDurableTypes.AgentChange | null };
  routines: RoutineService;
  routineTools: PiDurableTypes.Extension;
  todos: TodoService;
  todoTools: PiDurableTypes.Extension;
  todoPrompt: PiDurableTypes.Extension;
  proxy: SecretProxyService;
  stopWatching: () => Promise<void>;
}

export interface BotPlansRestoreParams extends BotTargetParams {
  plans: ContractsTypes.TodoPlans;
}

export interface BotTargetParams {
  instanceId: string;
  botId: string;
  conversationId?: number;
}

export interface BotConversationsDocument extends PiDurableTypes.JsonObject {
  chats: Record<string, { name: string; createdAt: number }>;
  closed: Record<string, { name: string; closedAt: number }>;
  order: number[];
}

export interface BotTraceParams extends BotTargetParams {
  from: number;
  to: number;
}

export interface BotMcpAuthParams extends BotTargetParams {
  name: string;
}

export interface BotServiceParams {
  models: ModelService;
  mcp: BotMcpService;
  all: () => BotTargetParams[];
  find: (params: BotTargetParams) => BotTarget | undefined;
  onBusy: (params: BotTargetParams) => void;
  allowAlways: (params: BotTargetParams & { toolNames: string[] }) => void;
  secrets: BotSecrets;
  accounts: BotAccounts;
  manage: BotManage;
  spaces: SpaceManage;
  browser: BrowserService;
  webSearch: WebSearchService;
  judge: JudgeService;
  runtimesDir: string;
  cacheDir: string;
}

export interface BotSecrets {
  source: SecretProxySource;
  seen: (params: BotTargetParams) => Promise<SecretProxySeen[]>;
  save: (params: BotSecretSave) => Promise<void>;
}

export interface BotSecretSave extends BotTargetParams {
  name: string;
  hosts: string[];
  value: string;
  scope: 'space' | 'bot';
}

export interface BotSecretDocument extends PiDurableTypes.JsonObject {
  request: { name: string; hosts: string[]; status: 'pending' | 'saved' | 'skipped' } | null;
}

export const botAccountUseArgs = z.object({ spaceId: z.string().catch(''), accountId: z.string().catch('') }).catch({ spaceId: '', accountId: '' });

export interface BotAccountDocument extends PiDurableTypes.JsonObject {
  request: { connector: string; scopes: string[]; status: 'pending' | 'connected' | 'skipped'; accountId: string | null } | null;
}

export interface BotAccountAnswerParams extends BotTargetParams {
  questionId: number;
  accountId: string | null;
}

export interface BotAccounts {
  connectors: () => ContractsTypes.AccountConnector[];
  list: () => ContractsTypes.AccountSummary[];
}

export interface BotSecretAnswerParams extends BotTargetParams {
  questionId: number;
  value: string | null;
  scope: 'space' | 'bot';
}

export interface BotServiceDeps extends BotServiceParams {
  alarm: AlarmService;
  open: Map<string, Promise<BotOpen>>;
  busy: Set<string>;
  answeredAt: Map<string, number>;
  questions: Map<string, BotQuestionWait[]>;
  building: Map<string, Set<string>>;
  buildingSpaces: Map<string, Set<string>>;
  mocked: Map<string, 'shown' | 'approved'>;
  chatEvents: EventTarget;
  talks: Map<string, ContractsTypes.BotTalk>;
  outside: Map<string, OutsideDelivery>;
  outsideCreating: Map<string, Promise<number>>;
  heavyDrafts: Map<string, number>;
  providerSpend: { next: number; value: Map<string, ContractsTypes.UsageMeasure> };
  reconfigure: (target: BotTargetParams) => Promise<void>;
}

export interface BotQuestionWait {
  question: ContractsTypes.BotQuestion;
  conversationId: number;
  since: number;
  cancel: () => Promise<void>;
}

export interface BotNewConversationParams extends BotTargetParams {
  name?: string;
}

export interface BotForkParams extends BotTargetParams {
  entryId: number;
}

export interface BotDeleteConversationParams extends BotTargetParams {
  conversationId: number;
  memory?: ContractsTypes.BotCloseMemoryChoice;
}

export interface BotCloseReviewParams extends BotTargetParams {
  conversationId: number;
}

export interface BotMoveConversationsParams extends BotTargetParams {
  order: number[];
}

export interface BotRenameConversationParams extends BotTargetParams {
  conversationId: number;
  name: string;
}

export interface BotWaitCancelParams extends BotTargetParams {
  waitId: string;
}

export interface BotApproval extends PiDurableTypes.JsonObject {
  id: string;
  botId: string;
  toolName: string;
  arguments: PiDurableTypes.JsonObject;
  question: string;
  createdAt: number;
  expiresAt: number;
  status: 'pending' | 'allowed' | 'denied' | 'expired';
  answeredAt: number | null;
}

export interface BotApprovalShown {
  id: string;
  question: string;
  canAlways: boolean;
  conversationId: number;
}

export interface BotApprovalDocument extends PiDurableTypes.JsonObject {
  approval: BotApproval | null;
}

export type BotDecision = 'allow' | 'deny' | 'ask' | 'judge';

export interface BotToolCall {
  name: string;
  arguments: BotToolArgs;
  isReadOnly: boolean;
  isOwn: boolean;
  isAlwaysAsk: boolean;
  isAskEvenBypass: boolean;
  isSystem: boolean;
  approved: boolean;
}

export interface BotAnswerParams extends BotTargetParams {
  questionId: number;
  answer: 'yes' | 'no' | 'always';
}

export interface BotCommandParams extends BotTargetParams {
  command: ContractsTypes.BotCommand;
  note: string;
  memory?: ContractsTypes.BotCloseMemoryChoice;
}

export interface BotSubagentParams extends BotTargetParams {
  name: string;
}

export interface BotQueueParams extends BotTargetParams {
  submissionId: number;
  action: 'now' | 'remove';
}

export interface BotQuestionReplyParams extends BotTargetParams {
  questionId: number;
  choices: string[];
  other: string | null;
}

export interface BotStorageParts {
  chatHistory: number;
  memory: number;
  attachments: number;
  results: number;
  drafts: number;
  tools: number;
  other: number;
}

export interface BotStorageChat {
  name: string;
  at: number | null;
  weight: number;
}

export interface BotCloseParams {
  instanceId: string;
  botId?: string;
}

export interface BotWorkflowAskParams extends BotTargetParams {
  workflowName: string;
  task: string;
  inputs: { name: string; text: string }[];
  requestId: string;
}

export type BotWorkflowAnswer = { status: 'done'; text: string } | { status: 'failed'; reason: string };

export interface BotSendParams extends BotTargetParams {
  text: string;
  hint?: string;
  attachments: ContractsTypes.BotAttachmentUpload[];
  requestId?: string;
}

export interface BotWatchParams extends BotTargetParams {
  signal?: AbortSignal;
}

export interface BotApprovalRequest {
  harness: PiDurableTypes.Harness;
  call: BotToolCall;
  question: string;
  taskId: PiDurableTypes.TaskId;
  conversationId: PiDurableTypes.ConversationId;
  context: Context;
}

export interface BotPermissionParams {
  harness: () => PiDurableTypes.Harness;
  readOnly: Set<string>;
  own: Set<string>;
  alwaysAsk: Set<string>;
  questions: Map<string, (args: BotToolArgs) => string | Promise<string>>;
}

export type BotBashKind = 'read' | 'risky' | 'system' | 'normal';

export const botTraceTask = z.object({
  id: z.number(),
  kind: z.string(),
  startedAt: z.number().optional(),
  endedAt: z.number().optional(),
  input: z.unknown(),
  state: z.unknown(),
});

export const botTraceToolInput = z.object({ assistant: z.number(), callId: z.string() });

export const botTraceGenerationState = z.object({ outcome: z.object({ result: z.object({ entryId: z.number() }) }) });

export const botChatDeleted = z.object({ entryIds: z.array(z.number()).default([]) }).catch({ entryIds: [] });

export interface BotCompactDismissedDocument extends PiDurableTypes.JsonObject {
  taskId: string | null;
}

export interface BotJudgeParams {
  api: PiDurableTypes.HookApi;
  context: Context;
  harness: PiDurableTypes.Harness;
  callId: string;
}

export interface BotChatExtra {
  compactDismissed?: string | null;
  reactions?: ReactionDocument['reactions'];
  judged?: JudgeDocument['judged'];
  pins?: number[];
  earlier?: readonly PiDurableTypes.EntryRecord[];
  memoryNotes?: ContractsTypes.BotChat['memoryNotes'];
  skillNote?: ContractsTypes.BotChat['skillNote'];
  windowTokens?: number | null;
  background?: ContractsTypes.BotChat['background'];
}
