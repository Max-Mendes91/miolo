import { BOT_NO_SPACE } from '@miolo/contracts';
import { instanceSpaceRefreshInput } from '../../types/instance.types';
import { moduleToolText } from '../module/module.utils';
import { INSTANCE_REFRESH_TOOL } from './instance.constants';
import { instanceBotDir, instanceBotFind, instanceRunningOf } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type { BotTarget, BotTool } from '@miolo/agents';

export function instanceQueryBot(deps: InstanceTypes.InstanceServiceDeps, params: InstanceTypes.InstanceBotParams): BotTarget {
  const { running, bot: { values } } = instanceBotFind(deps, params);

  const managed = values.spaces
    .filter((spaceId) => spaceId !== params.instanceId)
    .flatMap((spaceId) => {
      const space = instanceRunningOf(deps, spaceId);

      return space ? [space] : [];
    });

  return {
    ...params,
    dir: instanceBotDir(running.context.dataDir, params.botId),
    label: running.context.label,
    face: values.face,
    settings: running.context.settings,
    spaces: managed.map((space) => ({ id: space.context.instanceId, label: space.context.label, settings: space.context.settings })),
    moduleIds: [...new Set([running, ...managed].map((space) => space.module.definition.id).filter((id) => id !== BOT_NO_SPACE))],
    managesSpaces: values.managesSpaces,
    browser: values.browser,
    images: values.images,
    artifacts: values.artifacts,
    buildsModules: values.buildsModules,
    computer: values.computer,
    chrome: values.chrome,
    memory: values.memory,
    learns: values.learns,
    compactAt: values.compactAt,
    planFirst: values.planFirst,
    draftsAutoClean: values.draftsAutoClean,
    skillLearning: values.skillLearning,
    name: values.name,
    on: values.on,
    model: values.model ?? deps.state.config.defaultModel,
    backgroundModel: deps.state.config.backgroundModel,
    closeMemory: deps.state.config.closeMemory ?? 'ask',
    fallback: values.fallback ?? undefined,
    thinking: values.thinking ?? undefined,
    instructions: values.instructions,
    globalInstructions: values.globalInstructions ? deps.state.config.botInstructions.trim() : '',
    permission: values.permission,
    whenBusy: values.whenBusy,
    alwaysAllow: values.alwaysAllow,
    judgeRules: values.judgeRules,
    inherit: values.inherit,
    sharedSkills: values.sharedSkills,
    sharedMcp: values.sharedMcp,
    offSkills: values.offSkills,
    onSkills: values.onSkills,
    spaceTools: (running.module.tools ?? []).filter((tool) => tool.isBoardOnly !== true).map((tool) => tool.name),
    tools: [
      ...instanceBotTools(running, ''),
      ...managed.flatMap((space) => instanceBotTools(space, `${space.context.instanceId}__`)),
      ...(params.instanceId !== BOT_NO_SPACE || managed.length > 0 ? [instanceRefreshTool()] : []),
    ],
  };

  function instanceRefreshTool(): BotTool {
    const { $schema: _dialect, ...parameters } = instanceSpaceRefreshInput.toJSONSchema({ io: 'input' });

    return {
      name: INSTANCE_REFRESH_TOOL,
      description: 'Read a space again now, after you changed its data without its own tools (a file, a shell command), so its card and Board show the change. Give the space ID: your own space or one you look after.',
      parameters,
      writes: false,
      isOwn: true,
      ask: async () => '',
      run: async (args) => {
        const { spaceId } = instanceSpaceRefreshInput.parse(args);
        const now = instanceBotFind(deps, params).bot.values;
        const isMine = spaceId === params.instanceId ? spaceId !== BOT_NO_SPACE : now.spaces.includes(spaceId);
        const space = instanceRunningOf(deps, spaceId);

        if (!isMine) {
          return `Refused: "${spaceId}" is not your space or one you look after.`;
        }

        if (!space) {
          return `"${spaceId}" is not running (it is off, broken or removed).`;
        }

        const state = await deps.onRefresh(spaceId);

        return state ? `${space.context.label} read again: ${state.level}${state.reason ? `, ${state.reason}` : ''}.` : `${space.context.label} changed while it was read; try again.`;
      },
    };
  }

  function instanceBotTools(space: InstanceTypes.InstanceRunning, prefix: string): BotTool[] {
    return (space.module.tools ?? []).filter((tool) => tool.isBoardOnly !== true).map((tool) => {
      const { $schema: _dialect, ...parameters } = tool.input.toJSONSchema({ io: 'input' });

      return {
        name: `${prefix}${tool.name}`,
        description: prefix ? `${tool.description} (space "${space.context.label}")` : tool.description,
        parameters,
        writes: tool.writes === true || tool.changes === true,
        isOwn: false,
        ask: async (args) => {
          const input = tool.input.parse(args);

          return await tool.ask?.(input) ?? `Run ${prefix}${tool.name} with ${JSON.stringify(input)}?`;
        },
        run: async (args) => {
          const current = instanceRunningOf(deps, space.context.instanceId) ?? space;
          const live = current.module.tools?.find((candidate) => candidate.name === tool.name) ?? tool;
          const isChange = live.writes === true || live.changes === true;

          if (isChange && tool.writes !== true && tool.changes !== true) {
            return `Refused: ${prefix}${tool.name} was reloaded and now changes data, so it needs a fresh permission check; call it again on your next turn.`;
          }

          const text = moduleToolText(current.module.definition.id, await live.run(live.input.parse(args), current.context));

          if (isChange) {
            deps.onWrote(current.context.instanceId);
          }

          return text;
        },
      };
    });
  }
}
