import { BOT_NO_SPACE } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { BROWSER_PROMPT } from '../browser/browser.constants';
import { IMAGE_PROMPT } from '../image/image.constants';
import { modelRef } from '../model/model.utils';
import { SCREEN_PROMPT } from '../screen/screen.constants';
import { VIDEO_PROMPT } from '../video/video.constants';
import { WEB_READ_PROMPT } from '../web-read/web-read.constants';
import { WEB_SEARCH_PROMPT } from '../web-search/web-search.constants';
import { botResourcesMioloOn } from './bot-resources.utils';
import { BOT_ARTIFACT_PROMPT, BOT_CONDUCT_GUIDE, BOT_GLOBAL_INSTRUCTIONS_HEADING, BOT_GLOBAL_INSTRUCTIONS_ORDER, BOT_MIOLO_RULES, BOT_MODULE_BUILD_PROMPT, BOT_MODULE_FIX_PROMPT, BOT_PLAN_FIRST, BOT_SPACE_BUILD_PROMPT, BOT_TASTE_OFF, BOT_TASTE_SKILL, BOT_TEAMWORK, BOT_WORK_STYLE } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export function botAgent(
  target: BotTypes.BotTarget,
  extensions: PiDurableTypes.Extension[],
  readOnly: PiDurableTypes.ToolRegistration[],
  instructionFiles: string,
  [skillsPrompt, computerPrompt]: [string, string],
  compaction: { reserveTokens: number } | null,
) {
  const primary = target.model ?? target.fallback;

  if (!primary) {
    throw new Errors.VALIDATION_ERROR({ fields: { model: { message: `${target.name} has no model: choose one in its settings, or a default model in general settings.` } } });
  }

  return {
    model: modelRef({ primary, fallback: target.model ? target.fallback : undefined }),
    thinkingLevel: target.thinking ?? null,
    compaction,
    extensions,
    cwd: '.',
    tools: target.permission === 'read-only' ? readOnly : null,
    instructions: [
      '# Miolo runtime',
      'You are a bot inside Miolo, a desktop app. Pi Durable is your agent harness, running inside the Miolo service. Your model provider supplies inference, not the host or harness.',
      'Miolo persists your conversation and runs your tools. The available tool schemas describe your current capabilities; access is subject to your permission level. Each message you receive starts with the current date, time and time zone. Your working folder is your own; use the shell for anything else the computer can tell you.',
      BOT_CONDUCT_GUIDE,
      BOT_MIOLO_RULES,
      BOT_WORK_STYLE,
      BOT_TEAMWORK,
      target.planFirst ? BOT_PLAN_FIRST : '',
      instructionFiles,
      target.globalInstructions ? `${BOT_GLOBAL_INSTRUCTIONS_HEADING}\n${target.globalInstructions}\n${BOT_GLOBAL_INSTRUCTIONS_ORDER}` : '',
      target.instructions.trim(),
      '# Your space',
      target.instanceId === BOT_NO_SPACE
        ? `You are ${target.name}, a bot with no space of its own.`
        : `You are ${target.name}, a bot of the space "${target.label}".\n\nIts settings: ${JSON.stringify(target.settings)}`,
      target.spaces.length > 0
        ? ['You also manage these spaces. Their tools are named `<space id>__<tool>`:', ...target.spaces.map((space) => `- "${space.label}" (${space.id}), settings: ${JSON.stringify(space.settings)}`)].join('\n')
        : '',
      WEB_SEARCH_PROMPT,
      WEB_READ_PROMPT,
      VIDEO_PROMPT,
      SCREEN_PROMPT,
      computerPrompt,
      IMAGE_PROMPT,
      target.browser ? BROWSER_PROMPT : '',
      target.artifacts ? BOT_ARTIFACT_PROMPT : '',
      target.managesSpaces ? BOT_SPACE_BUILD_PROMPT : '',
      target.tools.some((tool) => tool.name === 'module_new') ? BOT_MODULE_BUILD_PROMPT : '',
      target.buildsModules === 'own' && target.tools.some((tool) => tool.name === 'module_edit') ? `${BOT_MODULE_FIX_PROMPT}\nYour spaces' modules: ${target.moduleIds.join(', ')}.` : '',
      (target.artifacts || target.managesSpaces || target.buildsModules !== 'off') && !botResourcesMioloOn(target, BOT_TASTE_SKILL) ? BOT_TASTE_OFF : '',
      skillsPrompt ? `# Skills\n${skillsPrompt}` : '',
      '# Search',
      'Keep reports and drafts with file_write. Before answering about earlier decisions or what other bots know, search with brain_search.',
      '# Files',
      'To give the owner a file (a spreadsheet, a report, a picture), make it in your folder and send it with file_send. Never paste a long file into your reply.',
      '# Routines',
      'When asked to do something on a schedule, make a routine with bot_routine_create. Something that happens once ("in 2 minutes", "tomorrow at 9") is a once routine, with runAt counted from the current time at the start of the message; an interval is only for something that repeats.',
    ].join('\n\n'),
  };
}
