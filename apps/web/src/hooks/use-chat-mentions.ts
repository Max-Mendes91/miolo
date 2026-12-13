import { useEffect, useRef, useState } from 'react';
import { chatMentionBotTyped } from '../components/chat/chat-mention.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { ChatMentionBot, ChatMentions } from '../types/chat.types';
import type { BotConversation } from '@miolo/contracts';

export function useChatMentions(instanceId: string, botId: string, own: BotConversation[]): ChatMentions {
  const [found, setFound] = useState<{ bots: ChatMentionBot[]; skills: string[] }>({ bots: [], skills: [] });
  const [others, setOthers] = useState(() => new Map<string, BotConversation[]>());
  const asked = useRef(new Set<string>());

  useEffect(() => {
    let alive = true;

    void Promise.all([
      rpc.instances.list().catch(() => []),
      rpc.bots.skillCatalog({ instanceId, botId }).catch(() => []),
    ]).then(([instances, skills]) => {
      if (!alive) {
        return;
      }

      const bots = instances.flatMap((instance) => instance.bots.filter((bot) => bot.id !== botId).map((bot) => ({
        instanceId: instance.id, botId: bot.id, name: bot.name,
      })));

      setFound({
        bots: bots.filter((bot, at) => bots.findIndex((other) => other.name === bot.name) === at),
        skills: [...new Set(skills.filter((skill) => skill.isActive).map((skill) => skill.name))],
      });
    });

    return () => {
      alive = false;
    };
  }, [instanceId, botId]);

  const watch = (draft: string) => {
    const bot = chatMentionBotTyped(draft, found.bots);

    if (!bot) {
      asked.current.clear();

      return;
    }

    if (asked.current.has(bot.name)) {
      return;
    }

    asked.current.add(bot.name);
    void rpc.bots.conversations({ instanceId: bot.instanceId, botId: bot.botId }).then(
      (conversations) => setOthers((loaded) => new Map(loaded).set(bot.name, conversations)),
      () => asked.current.delete(bot.name),
    );
  };

  return { lists: { ...found, own, others }, watch };
}
