/** Chat service — LLM follow-up Q&A with fallback. */

import { LlmError } from '../../shared/errors.js';
import { buildChatPrompt } from '../prompts/chatPrompt.js';
import { sanitize } from '../prompts/sanitize.js';
import type { LlmClient } from '../adapters/gemini.js';
import type { Logger } from '../logger.js';
import type { Config } from '../config.js';
import type { ChatResponse } from '../../shared/types.js';
import { CHAT_MAX_WORDS } from '../../shared/constants.js';
import { t } from '../domain/knowledge/translations.js';
import type { Language } from '../../shared/types.js';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatInput {
  language: Language;
  contextSummary: string;
  planActionTitles: string[];
  turns: ChatTurn[];
}

/** Off-topic / medical pre-check: keyword heuristic to avoid calling the LLM. */
function isOffTopic(text: string): boolean {
  const lower = text.toLowerCase();
  const medical = ['diagnose', 'diagnos', 'prescription', 'medication', 'medicine', 'drug', 'dose', 'mg', 'symptom treatment'];
  const offTopic = ['stocks', 'weather forecast', 'sports', 'cricket', 'recipe', 'code', 'programming'];
  return medical.some((kw) => lower.includes(kw)) || offTopic.some((kw) => lower.includes(kw));
}

function isMedical(text: string): boolean {
  const lower = text.toLowerCase();
  return ['diagnose', 'diagnos', 'my medicine', 'my drug', 'dosage', 'treat my'].some((kw) => lower.includes(kw));
}

/** Generates a chat reply via LLM with graceful fallback. */
export class ChatService {
  constructor(
    private readonly llm: LlmClient,
    private readonly logger: Logger,
    private readonly config: Pick<Config, 'GEMINI_MAX_OUTPUT_TOKENS'>,
  ) {}

  async chat(input: ChatInput): Promise<ChatResponse> {
    const lastTurn = input.turns[input.turns.length - 1];
    if (!lastTurn || lastTurn.role !== 'user') {
      return { reply: t('chat.unavailable', input.language), source: 'unavailable' };
    }

    const userText = sanitize(lastTurn.text, 500);
    if (isMedical(userText)) {
      return { reply: t('chat.medical', input.language), source: 'ai' };
    }
    if (isOffTopic(userText)) {
      return { reply: t('chat.offTopic', input.language), source: 'ai' };
    }

    const sanitisedTurns = input.turns.map((turn) => ({
      role: turn.role,
      text: sanitize(turn.text, 500),
    }));

    const { system, user } = buildChatPrompt({
      language: input.language,
      contextSummary: input.contextSummary,
      planActionTitles: input.planActionTitles.join(', '),
      turns: sanitisedTurns,
    });

    try {
      const signal = AbortSignal.timeout(10_000);
      const reply = await this.llm.generateText({ system, user, maxOutputTokens: this.config.GEMINI_MAX_OUTPUT_TOKENS, signal });
      const trimmed = truncateToWords(sanitize(reply), CHAT_MAX_WORDS);
      this.logger.info('Chat reply generated');
      return { reply: trimmed, source: 'ai' };
    } catch (err) {
      const outcome = err instanceof LlmError ? err.outcome : 'unavailable';
      this.logger.warn({ outcome }, 'Chat LLM failed');
      return { reply: t('chat.unavailable', input.language), source: 'unavailable' };
    }
  }
}

function truncateToWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ') + '…';
}
