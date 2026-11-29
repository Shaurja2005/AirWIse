import { sanitize } from './sanitize.js';
import { CHAT_SYSTEM_ADDITION, SYSTEM_PROMPT } from './system.js';

export interface ChatTurnForPrompt {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatPromptFacts {
  language: string;
  contextSummary: string;
  planActionTitles: string;
  turns: ChatTurnForPrompt[];
}

/**
 * Pure function that builds the chat prompt. User text is sanitised before inclusion.
 * @param facts - Context, plan actions, and conversation turns.
 */
export function buildChatPrompt(facts: ChatPromptFacts): { system: string; user: string } {
  const sanitisedTurns = facts.turns
    .map((t) => `<user_input role="${t.role}">${sanitize(t.text, 500)}</user_input>`)
    .join('\n');

  const user = `LANGUAGE: ${facts.language}
CONTEXT: ${facts.contextSummary}
PLAN_ACTION_TITLES: ${facts.planActionTitles}
CONVERSATION (most recent last, max 6 turns):
${sanitisedTurns}
Reply to the last user message.`;

  return {
    system: `${SYSTEM_PROMPT}\n\n${CHAT_SYSTEM_ADDITION}`,
    user,
  };
}
