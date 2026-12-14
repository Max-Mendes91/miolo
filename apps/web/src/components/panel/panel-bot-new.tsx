import { BOT_BODIES, BOT_COLORS, BOT_NEW_PERMISSION, botSettings } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import { useProviderModels } from '../../hooks/use-provider-models';
import { rpc } from '../../services/rpc/rpc.client';
import { PanelBotPage } from './panel-bot-page';
import type { BotSummary, ModuleBotSuggestion } from '@miolo/contracts';

const PANEL_BOT_DEFAULTS = botSettings.pick({
  permission: true,
  whenBusy: true,
  alwaysAllow: true,
  judgeRules: true,
  secrets: true,
  inherit: true,
  sharedSkills: true,
  sharedMcp: true,
  offSkills: true,
  onSkills: true,
  spaces: true,
  managesSpaces: true,
  browser: true,
  artifacts: true,
  buildsModules: true,
  computer: true,
  chrome: true,
  memory: true,
  learns: true,
  compactAt: true,
  planFirst: true,
  draftsAutoClean: true,
  alwaysNotify: true,
  skillLearning: true,
  outsideAgents: true,
  addsNotes: true,
}).parse({});

interface PanelBotNewProps {
  instanceId: string;
  module: string;
  spaceLabel: string;
  bots: BotSummary[];
  onCreated: (botId: string) => void;
}

export function PanelBotNew({ instanceId, module, spaceLabel, bots, onCreated }: PanelBotNewProps) {
  const models = useProviderModels();
  const [suggested, setSuggested] = useState<ModuleBotSuggestion | null>(null);
  const madeNames = bots.map((bot) => bot.name).join('\n');

  useEffect(() => {
    void rpc.modules.list().then((known) => {
      const made = new Set(madeNames.split('\n'));
      const unused = known.find((candidate) => candidate.id === module)?.bots.find((bot) => !made.has(bot.name));

      setSuggested(unused ?? null);
    });
  }, [module, madeNames]);

  return (
    <PanelBotPage
      botId={null}
      instanceId={instanceId}
      key={suggested?.name ?? ''}
      models={models}
      page={null}
      spaceLabel={spaceLabel}
      stored={{
        on: true,
        name: '',
        face: { body: BOT_BODIES[0], color: BOT_COLORS.find((color) => !bots.some((bot) => bot.face.color === color)) ?? 'grey' },
        backdrop: 'none',
        voice: { id: null, speaks: false },
        images: 'auto',
        model: null,
        fallback: null,
        thinking: null,
        instructions: '',
        globalInstructions: true,
        ...PANEL_BOT_DEFAULTS,
        ...suggested,
        permission: suggested?.permission ?? BOT_NEW_PERMISSION,
      }}
      onBack={null}
      onCreated={onCreated}
      onSaved={onCreated}
    />
  );
}
