import { ArrowDown } from 'lucide-react';
import { Fragment, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useBotChat } from '../../hooks/use-bot-chat';
import { useBotConversations, useBotConversationsPick } from '../../hooks/use-bot-conversations';
import { useBotDirectory } from '../../hooks/use-bot-directory';
import { useBotSeen } from '../../hooks/use-bot-seen';
import { useBotTalks } from '../../hooks/use-bot-talks';
import { useBotThreads } from '../../hooks/use-bot-threads';
import { useBotWaits } from '../../hooks/use-bot-waits';
import { useChatDelete } from '../../hooks/use-chat-delete';
import { useChatMentions } from '../../hooks/use-chat-mentions';
import { useChatPin } from '../../hooks/use-chat-pin';
import { useChatSearch } from '../../hooks/use-chat-search';
import { useChatSpeak } from '../../hooks/use-chat-speak';
import { useChatTalkAway } from '../../hooks/use-chat-talk-away';
import { useChatThreadTabs } from '../../hooks/use-chat-thread-tabs';
import { useWordReveal } from '../../hooks/use-word-reveal';
import { ChatAsk } from './chat-ask';
import backdrop from './chat-backdrop.module.css';
import { ChatBackground } from './chat-background';
import { ChatBotsContext } from './chat-bots-context';
import { ChatComposer } from './chat-composer';
import { ChatEmpty } from './chat-empty';
import { ChatMemory } from './chat-memory';
import { chatMentionNotes } from './chat-mention.utils';
import { ChatNotice } from './chat-notice';
import { ChatPins } from './chat-pins';
import { ChatQueue } from './chat-queue';
import { ChatRoutines } from './chat-routines';
import { ChatSearch } from './chat-search';
import { ChatSessionEnd } from './chat-session-end';
import { ChatSkill } from './chat-skill';
import { ChatSummary } from './chat-summary';
import { ChatTabs } from './chat-tabs';
import { ChatTalk } from './chat-talk';
import { ChatTalkBar } from './chat-talk-bar';
import { ChatThreadHead } from './chat-thread-head';
import { ChatThreadsContext } from './chat-threads-context';
import { ChatTurn } from './chat-turn';
import { ChatUndo } from './chat-undo';
import { ChatWaits } from './chat-waits';
import { ChatWriting } from './chat-writing';
import styles from './chat.module.css';
import { chatBotStyle, chatDraftKey, chatLastSent, chatMemoryAt, chatPanesUsed, chatRevealTarget, chatTalksAsked, chatTalksPlaced, chatThreadRef } from './chat.utils';
import type * as ChatTypes from '../../types/chat.types';
import type { ArtifactSummary, BotSettingPage, BotSummary } from '@miolo/contracts';

const CHAT_PAGE = 60;

interface ChatRootProps {
  instanceId: string;
  bot: BotSummary;
  limit?: number;
  focusEntryId?: number | null;
  spaces?: ChatTypes.ChatSpaces;
  onArtifact?: (artifact: ArtifactSummary) => void;
  onLink?: (url: string) => void;
  onTerminal?: () => void;
  onBrowserTab?: (tabId: string) => void;
  onTrace?: (trace: ChatTypes.ChatTraceRange) => void;
  onSetting?: (page: BotSettingPage) => void;
  onThread?: (other: { instanceId: string; botId: string }) => void;
}

export function ChatRoot({
  instanceId, bot, limit, focusEntryId = null, spaces, onArtifact, onLink, onTerminal, onBrowserTab, onTrace, onSetting, onThread,
}: ChatRootProps) {
  // oxlint-disable-next-line react-extra/hook-use-state -- the time the chat opened is set once and never changes.
  const [openedAt] = useState(() => Date.now());
  const opened = useRef<{ conversationId: number | undefined; ids: Set<string> } | null>(null);
  const composer = useRef<ChatTypes.ChatComposerHandle>(null);

  const directory = useBotDirectory();
  const talks = useBotTalks();
  const tabs = useBotConversations(instanceId, bot.id);
  const mentions = useChatMentions(instanceId, bot.id, tabs.conversations);
  const threads = useBotThreads(instanceId, bot.id);
  const conversationsPick = useBotConversationsPick();

  const threadOpen = (thread: ChatTypes.ChatThreadRef, isWriting: boolean) => {
    if (thread.instanceId === instanceId && thread.botId === bot.id) {
      threadTabs.open(thread.conversationId);

      if (isWriting) {
        requestAnimationFrame(() => composer.current?.focus());
      }

      return;
    }

    conversationsPick(thread.instanceId, thread.botId, thread.conversationId);
    onThread?.(thread);
  };

  const { conversationId } = tabs;
  const threadTabs = useChatThreadTabs(instanceId, bot.id, tabs);

  const {
    chat, failure, send, stop, queue, command, answer, reply, react, pin, answerSecret, answerAccount, saveSecret,
  } = useBotChat(instanceId, bot.id, conversationId, (frame) => {
    const all = chatPanesUsed(frame, openedAt);

    const known = opened.current;

    if (!known || known.conversationId !== conversationId) {
      opened.current = { conversationId, ids: new Set(all.map((use) => use.id)) };

      return;
    }

    const seen = known.ids;
    const used = all.filter((use) => !seen.has(use.id));

    used.forEach((use) => seen.add(use.id));

    const latest = used.at(-1);

    if (!latest || limit) {
      return;
    }

    if (latest.pane === 'artifact') {
      onArtifact?.(latest.artifact);
    } else if (latest.pane === 'web') {
      onBrowserTab?.(latest.tab);
    } else {
      onTerminal?.();
    }
  });

  useBotSeen(instanceId, bot);
  const waits = useBotWaits(instanceId, bot.id, conversationId, limit === undefined);
  const isBusy = chat?.busy ?? false;
  const { thread, isPinned, toLatest, release, onScroll } = useChatPin();
  const [page, setPage] = useState(CHAT_PAGE);
  const removal = useChatDelete(instanceId, bot.id, conversationId);
  const all = removal.visible(chat?.messages ?? []);
  const search = useChatSearch(all, focusEntryId, limit === undefined);
  const { focusId } = search;
  const chatRelease = useEffectEvent(release);

  useEffect(() => {
    if (focusId !== null) {
      chatRelease();
    }
  }, [focusId]);

  const focusAt = search.focusId === null ? -1 : all.findIndex((message) => message.entryId === search.focusId);
  const shownCount = limit ?? Math.max(page, focusAt < 0 ? 0 : all.length - focusAt + 5);
  const messages = all.slice(-shownCount);

  const asked = chatTalksAsked(talks, {
    instanceId,
    botId: bot.id,
    conversationId,
  }, all);

  const placed = chatTalksPlaced(asked, messages);
  const { talkAway, talkSeen } = useChatTalkAway(asked);

  const talkBox = (talk: (typeof asked)[number]) => (
    <ChatTalk
      isAsked
      key={talk.deliveryId}
      live={{ id: talk.deliveryId, state: talk.state, onSeen: talkSeen }}
      other={directory.get(`${talk.from.instanceId}/${talk.from.botId}`)}
      otherName={talk.from.name}
      selfName={bot.name}
      target={{ instanceId, botId: bot.id, conversationId: talk.conversationId }}
      thread={talk.threadName === null ? null : { id: talk.conversationId, name: talk.threadName }}
    />
  );

  const memoryAt = chatMemoryAt(messages, chat);
  const question = chat?.question ?? null;
  const lastAssistant = messages.filter((message) => message.role === 'assistant').at(-1);
  const waitingTool = question?.kind === 'approval' ? lastAssistant?.parts.flatMap((part) => (part.type === 'tool' && part.tool.status === 'running' ? [part.tool] : [])).at(-1) : undefined;
  const target = chatRevealTarget(chat, openedAt);
  const { revealed, isCaughtUp } = useWordReveal(target.text);
  const revealing = isCaughtUp ? null : target.finishedId;

  const { stopReading } = useChatSpeak({
    bot,
    messages: all,
    isBusy,
    openedAt,
    isShown: limit === undefined,
  });

  return (
    <ChatBotsContext value={directory}>
      <ChatThreadsContext value={{ open: threadOpen, talks }}>
        <div
          className={`${styles.root} ${backdrop.layer}`}
          data-backdrop={bot.backdrop}
          data-compact={limit ? true : undefined}
          style={chatBotStyle(bot.face.color)}
        >
          <ChatTabs
            activeId={tabs.activeId}
            botId={bot.id}
            botName={bot.name}
            conversations={tabs.conversations}
            end={(
              <ChatRoutines
                botName={bot.name}
                routines={waits.waits.filter((wait) => wait.kind === 'routine')}
                onSkip={(waitId) => void waits.cancel(waitId)}
              />
            )}
            failure={tabs.failure}
            instanceId={instanceId}
            isCompact={limit !== undefined}
            keptThreads={threadTabs.kept}
            threads={threads.filter((shown) => shown.side === 'received' || onThread !== undefined)}
            onCreate={() => void tabs.create()}
            onDelete={(id, memory) => void tabs.remove(id, memory)}
            onMove={(order) => void tabs.move(order)}
            onOpen={threadTabs.open}
            onRename={(id, name) => void tabs.rename(id, name)}
            onStartOver={(working, memory) => void tabs.startOver(working, memory)}
            onThread={(picked) => threadOpen(chatThreadRef(picked), false)}
            onThreadClose={threadTabs.close}
          />
          <ChatThreadHead
            botId={bot.id}
            botName={bot.name}
            conversation={threadTabs.shown}
            instanceId={instanceId}
            isCompact={limit !== undefined}
            talks={talks}
            onArchived={threadTabs.close}
          />
          {search.isOpen ? <ChatSearch search={search} /> : null}
          <ChatPins
            botName={bot.name}
            isCompact={limit !== undefined}
            messages={all}
            onJump={search.jump}
          />
          <div className={styles.threadBox}>
            <div
              className={styles.thread}
              ref={thread}
              onScroll={onScroll}
            >
              <div className={styles.threadInner}>
                {messages.length === 0 && !isBusy ? <ChatEmpty bot={bot} /> : null}
                {all.length > messages.length && !limit ? (
                  <button
                    className={styles.earlier}
                    type="button"
                    onClick={() => setPage(shownCount + CHAT_PAGE)}
                  >Show earlier messages</button>
                ) : null}
                {messages.map((message, index) => (
                  <Fragment key={message.id}>
                    {placed.beforeOf(message.id).map(talkBox)}
                    {message.entryId === chat?.sessionStart ? <p className={styles.session}>New session · the bot starts fresh from here</p> : null}
                    {message.entryId === chat?.summaryStart ? (
                      <ChatNotice
                        label="Messages above summarised · open to read what the bot kept"
                        text={chat.summaryText ?? ''}
                      />
                    ) : null}
                    <ChatTurn
                      approval={question && waitingTool ? {
                        toolId: waitingTool.id,
                        text: question.text,
                        canAlways: question.canAlways,
                        onAnswer: (choice) => void answer(question.id, choice),
                      } : null}
                      botId={bot.id}
                      botName={bot.name}
                      botVoice={bot.voice.id}
                      conversationId={conversationId}
                      instanceId={instanceId}
                      isCompact={limit !== undefined}
                      isFocus={message.entryId === search.focusId}
                      isLatest={index === messages.length - 1}
                      isNew={message.at >= openedAt}
                      message={message}
                      next={messages.at(index + 1) ?? null}
                      previous={index > 0 ? messages[index - 1] : null}
                      revealed={message.id === revealing ? revealed : null}
                      spaces={spaces}
                      onArtifact={onArtifact}
                      onBranch={() => void tabs.branch(conversationId, message.entryId)}
                      onDelete={() => removal.remove(message.entryId)}
                      onLink={onLink}
                      onPin={(isOn) => void pin(message.entryId, isOn)}
                      onQuote={(text) => composer.current?.quote(text)}
                      onReact={(emoji, isPresent) => void react(message.entryId, emoji, isPresent)}
                      onSetting={onSetting}
                      onTrace={onTrace ? (range) => onTrace({ ...range, conversationId }) : undefined}
                    />
                    <ChatMemory notes={memoryAt.get(message.entryId)} />
                  </Fragment>
                ))}
                {question ? (
                  <ChatAsk
                    isOnRow={waitingTool !== undefined}
                    key={question.id}
                    question={question}
                    onAccount={async (accountId) => answerAccount(question.id, accountId)}
                    onAnswer={(choice) => void answer(question.id, choice)}
                    onBrowserTab={onBrowserTab}
                    onReply={(choices, other) => void reply(question.id, choices, other)}
                    onSecret={async (value, scope) => answerSecret(question.id, value, scope)}
                  />
                ) : null}
                <ChatSessionEnd chat={chat} messages={all} />
                <ChatUndo removal={removal} />
                <ChatSummary chat={chat} />
                <ChatSkill
                  botId={bot.id}
                  botName={bot.name}
                  chat={chat}
                  instanceId={instanceId}
                  isCompact={limit !== undefined}
                />
                {placed.after.map(talkBox)}
                {isBusy && !question ? (
                  <ChatWriting
                    chat={chat}
                    revealed={revealed}
                  />
                ) : null}
              </div>
            </div>
            <ChatTalkBar
              botName={bot.name}
              isRaised={!isPinned}
              talk={talkAway}
            />
            {isPinned ? null : (
              <button
                className={styles.latest}
                type="button"
                onClick={toLatest}
              ><ArrowDown size={13} /> Jump to latest</button>
            )}
          </div>
          {failure ? <p className={styles.failure}>{failure}</p> : null}
          <ChatWaits
            botName={bot.name}
            waits={waits.waits.filter((wait) => wait.kind !== 'routine' && wait.id !== `question:${question?.id ?? ''}`)}
            onCancel={(waitId) => void waits.cancel(waitId)}
          />
          <ChatBackground
            botName={bot.name}
            chat={chat}
            target={{ instanceId, botId: bot.id, conversationId }}
          />
          <ChatQueue
            botName={bot.name}
            queued={chat?.queued ?? []}
            onQueue={(submissionId, action) => void queue(submissionId, action)}
          />
          <ChatComposer
            context={limit ? null : chat?.context}
            draftKey={chatDraftKey(instanceId, bot.id, conversationId)}
            isBusy={isBusy}
            isCompact={limit !== undefined}
            isCompacting={chat?.compacting ?? false}
            isOff={!bot.on}
            lastSent={chatLastSent(chat)}
            mentions={mentions}
            ref={composer}
            onCommand={(name, note) => void command(name, note)}
            onSecret={saveSecret}
            onSend={async (text, attachments) => {
              stopReading();
              toLatest();

              return send(text, attachments, chatMentionNotes(text, mentions.lists));
            }}
            onStop={() => void stop()}
          />
        </div>
      </ChatThreadsContext>
    </ChatBotsContext>
  );
}
