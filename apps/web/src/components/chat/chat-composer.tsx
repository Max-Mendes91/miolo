import { botAttachmentUpload } from '@miolo/contracts';
import { motionTokens, Tooltip } from '@miolo/ui';
import { ArrowUp, Plus, Square, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { ChatContext } from './chat-context';
import { chatDraftTake, chatDraftWatch } from './chat-draft.utils';
import { ChatSecret } from './chat-secret';
import { chatSecretFind } from './chat-secret.utils';
import { ChatVoice } from './chat-voice';
import styles from './chat.module.css';
import { chatImageFit, chatPlaceholder, chatSuggestions, chatTypedCommand } from './chat.utils';
import type * as ChatTypes from '../../types/chat.types';
import type { BotAttachmentUpload, BotChat, BotCommand } from '@miolo/contracts';
import type { Ref } from 'react';

const CHAT_FILE_MAX = 10 * 1024 * 1024;

const CHAT_IMAGE_SIDE_MAX = 1920;

const CHAT_DRAFT_PREFIX = 'miolo.chat.draft.';

const CHAT_FIELD_LINE_PX = 22;

const CHAT_FIELD_MAX_PX = 8 * CHAT_FIELD_LINE_PX;

interface ChatComposerProps {
  isBusy: boolean;
  isOff: boolean;
  isCompact?: boolean;
  isCompacting?: boolean;
  draftKey: string;
  ref?: Ref<ChatTypes.ChatComposerHandle>;
  lastSent: string | null;
  mentions?: ChatTypes.ChatMentions;
  onCommand?: (command: BotCommand, note: string) => void;
  context?: BotChat['context'];
  onSend: (text: string, attachments: BotAttachmentUpload[]) => Promise<boolean>;
  onSecret: (secret: ChatTypes.ChatSecretSave) => Promise<boolean>;
  onStop: () => void;
}

export function ChatComposer(props: ChatComposerProps) {
  const { isBusy, isOff, isCompact = false, isCompacting = false, draftKey, ref, lastSent, mentions } = props;
  const { onSend, onSecret, onStop, onCommand, context = null } = props;
  const [draft, setDraft] = useState(() => localStorage.getItem(`${CHAT_DRAFT_PREFIX}${draftKey}`) ?? '');

  const keepDraft = (value: string) => {
    setDraft(value);
    mentions?.watch(value);

    if (value && chatSecretFind(value).length === 0) {
      localStorage.setItem(`${CHAT_DRAFT_PREFIX}${draftKey}`, value);
    } else {
      localStorage.removeItem(`${CHAT_DRAFT_PREFIX}${draftKey}`);
    }
  };

  const [attachments, setAttachments] = useState<BotAttachmentUpload[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isMultiline, setIsMultiline] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const reduced = useReducedMotion();
  const canSend = !isOff && !isCompacting && (draft.trim().length > 0 || attachments.length > 0);
  const isStop = isBusy && !canSend;
  const suggestions = mentions ? chatSuggestions(draft, mentions.lists) : [];
  const [confirming, setConfirming] = useState<string | null>(null);
  const [caught, setCaught] = useState<string[]>([]);

  const pick = (suggestion: ChatTypes.ChatSuggestion) => {
    if (!suggestion.command) {
      keepDraft(suggestion.insert);
      field.current?.focus();

      return;
    }

    if (suggestion.command === 'reset' && confirming !== 'reset') {
      setConfirming('reset');

      return;
    }

    setConfirming(null);
    keepDraft('');
    onCommand?.(suggestion.command, '');
  };

  const isTouch = matchMedia('(pointer: coarse)').matches;
  const [enterKeyHint, sendShortcut] = isTouch ? ['enter', ''] as const : [undefined, ' (Enter)'] as const;
  const waitHint = (isBusy ? 'Send: it waits until the bot is free' : 'Send') + sendShortcut;
  const sendHint = isStop ? 'Stop (Esc)' : waitHint;

  const size = (node: HTMLTextAreaElement) => {
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, CHAT_FIELD_MAX_PX)}px`;
  };

  const fit = () => {
    const node = field.current;

    if (node) {
      size(node);
      const style = getComputedStyle(node);
      const lines = Math.round((node.scrollHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)) / CHAT_FIELD_LINE_PX);
      const isEmpty = node.value === '';
      const isLong = node.value.includes('\n') || lines > 1;

      setIsMultiline((wasMultiline) => !isEmpty && (wasMultiline || isLong));
    }
  };

  useLayoutEffect(() => {
    if (field.current) {
      size(field.current);
    }
  }, [isMultiline]);

  useEffect(() => {
    const takeOffer = () => {
      const text = chatDraftTake(draftKey);

      if (text === null) {
        return;
      }

      const current = field.current?.value ?? '';
      const next = current ? `${current}\n\n${text}` : text;

      setDraft(next);
      localStorage.setItem(`${CHAT_DRAFT_PREFIX}${draftKey}`, next);
      field.current?.focus();
    };

    takeOffer();

    return chatDraftWatch(takeOffer);
  }, [draftKey]);

  useImperativeHandle(ref, () => ({
    quote: (text: string) => {
      const quoted = text.split('\n').map((line) => `> ${line}`).join('\n');

      keepDraft(draft ? `${draft}\n\n${quoted}\n\n` : `${quoted}\n\n`);
      field.current?.focus();
      requestAnimationFrame(fit);
    },
    focus: () => field.current?.focus(),
  }));

  const submit = () => {
    if (!canSend) {
      return;
    }

    const typed = chatTypedCommand(draft);

    if (typed && onCommand) {
      keepDraft('');
      onCommand(typed.command, typed.note);

      return;
    }

    const secrets = chatSecretFind(draft);

    if (secrets.length > 0) {
      setCaught(secrets);

      return;
    }

    send(draft.trim());
  };

  const send = (text: string) => {
    const sent = { text, files: attachments };

    keepDraft('');
    setAttachments([]);
    setFailure(null);
    requestAnimationFrame(fit);
    setIsSending(true);
    void onSend(sent.text, sent.files).then((isSent) => {
      setIsSending(false);

      if (isSent) {
        return;
      }

      setFailure('Not sent: the text was put back in the field. Send it again.');
      keepDraft(sent.text);
      setAttachments((current) => (current.length > 0 ? current : sent.files));
      requestAnimationFrame(fit);
    });
  };

  const attach = async (files: FileList | null) => {
    const picked = [...files ?? []].slice(0, 4 - attachments.length);

    const loaded = await Promise.all(picked.map(async (file) => {
      const fitted = await chatImageFit(file, CHAT_IMAGE_SIDE_MAX);

      if (fitted.size > CHAT_FILE_MAX) {
        return { name: file.name, upload: null };
      }

      const bytes = new Uint8Array(await fitted.arrayBuffer());
      let binary = '';

      for (const byte of bytes) {
        binary += String.fromCharCode(byte);
      }

      const parsed = botAttachmentUpload.safeParse({
        name: file.name,
        mediaType: fitted.type || file.type || 'application/octet-stream',
        data: btoa(binary),
      });

      return { name: file.name, upload: parsed.success ? parsed.data : null };
    }));

    const rejected = loaded.flatMap(({ name, upload }) => (upload ? [] : [name]));

    setFailure(rejected.length > 0 ? `Not attached: ${rejected.join(', ')}. Each file must be at most 10 MB.` : null);
    setAttachments((current) => [...current, ...loaded.flatMap(({ upload }) => (upload ? [upload] : []))]);
  };

  return (
    <>
      {failure ? <p className={styles.failure}>{failure}</p> : null}
      <p className={styles.sending} hidden={!isSending}>Sending…</p>
      {suggestions.length > 0 ? (
        <ul aria-label="Suggestions" className={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <li key={suggestion.key}>
              <button
                className={styles.suggestion}
                type="button"
                onClick={() => pick(suggestion)}
                onMouseDown={(event) => event.preventDefault()}
              >
                <strong>{suggestion.label}</strong>
                <span>{suggestion.command !== null && confirming === suggestion.command ? 'Start a new session? Choose it again to confirm.' : suggestion.note}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {caught.length > 0 ? (
        <ChatSecret
          key={caught.join(' ')}
          secrets={caught}
          text={draft}
          onDone={(names) => {
            setCaught([]);
            send([...names ?? []].reduce((text, [secret, name]) => text.replaceAll(secret, `$${name}`), draft.trim()));
          }}
          onSave={onSecret}
        />
      ) : null}
      <form
        className={styles.composer}
        data-compact={isCompact || undefined}
        data-multiline={isMultiline || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {attachments.length > 0 ? (
          <div className={styles.chips}>
            {attachments.map((attachment, index) => (
              <motion.span
                animate={{ opacity: 1, scale: 1 }}
                className={styles.chip}
                initial={reduced ? false : { opacity: 0, scale: 0.9 }}
                key={`${attachment.name}:${index}`}
                transition={motionTokens.spring.snappy}
              >
                {attachment.name}
                <button
                  aria-label={`Remove ${attachment.name}`}
                  type="button"
                  onClick={() => setAttachments((current) => current.filter((_, item) => item !== index))}
                ><X size={12} /></button>
              </motion.span>
            ))}
          </div>
        ) : null}
        <div className={styles.composerRow}>
          <Tooltip content="Attach files" side="top">
            <label aria-label="Attach files" className={styles.attach}>
              <Plus size={17} />
              <input
                multiple
                disabled={isOff || attachments.length >= 4}
                type="file"
                onChange={(event) => {
                  void attach(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
          </Tooltip>
          <textarea
            aria-label="Message"
            className={styles.field}
            disabled={isOff || isCompacting}
            enterKeyHint={enterKeyHint}
            placeholder={chatPlaceholder(isOff, isCompacting)}
            ref={field}
            rows={1}
            value={draft}
            onChange={(event) => {
              keepDraft(event.target.value);
              fit();
            }}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('Files')) {
                event.preventDefault();
              }
            }}
            onDrop={(event) => {
              if (event.dataTransfer.files.length === 0 || isOff) {
                return;
              }

              event.preventDefault();
              void attach(event.dataTransfer.files);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp' && !draft && lastSent) {
                event.preventDefault();
                keepDraft(lastSent);
                requestAnimationFrame(fit);

                return;
              }

              if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey && suggestions[0]) {
                event.preventDefault();
                pick(suggestions[0]);

                return;
              }

              if (event.key !== 'Enter' || event.shiftKey || isTouch) {
                return;
              }

              event.preventDefault();
              submit();
            }}
            onPaste={(event) => {
              if (event.clipboardData.files.length === 0 || isOff) {
                return;
              }

              event.preventDefault();
              void attach(event.clipboardData.files);
            }}
          />
          <ChatContext
            context={context}
            isDisabled={isBusy || isCompacting}
            onCompact={() => onCommand?.('compact', '')}
          />
          <ChatVoice
            field={field}
            isCompact={isCompact}
            isOff={isOff}
            onDraft={(value) => {
              keepDraft(value);
              requestAnimationFrame(fit);
            }}
            onFailure={setFailure}
          />
          <Tooltip content={sendHint} side="top">
            <button
              aria-label={isStop ? 'Stop' : 'Send'}
              className={styles.send}
              data-busy={isStop || undefined}
              disabled={!isStop && !canSend}
              type={isStop ? 'button' : 'submit'}
              onClick={isStop ? onStop : undefined}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={styles.sendIcon}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: isStop ? -8 : 0, scale: 0.6 }}
                  initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                  key={isStop ? 'stop' : 'send'}
                  transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
                >{isStop ? <Square fill="currentColor" size={11} /> : <ArrowUp size={16} />}</motion.span>
              </AnimatePresence>
            </button>
          </Tooltip>
        </div>
      </form>
    </>
  );
}
