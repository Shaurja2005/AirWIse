/** Chat service — LLM follow-up Q&A with injection defence and fallback. */

import { LlmError } from '../../shared/errors.js';
import { CHAT_MAX_CHARS, CHAT_MAX_TURNS, CHAT_MAX_WORDS } from '../../shared/constants.js';
import type { ChatResponse, Language } from '../../shared/types.js';
import type { LlmClient } from '../adapters/gemini.js';
import { t } from '../domain/knowledge/translations.js';
import type { Config } from '../config.js';
import type { Logger } from '../logger.js';
import { buildChatPrompt } from '../prompts/chatPrompt.js';
import { sanitize } from '../prompts/sanitize.js';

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

const MEDICAL_KEYWORDS = [
  'diagnos',
  'prescription',
  'medication',
  'medicine',
  'inhaler dose',
  'dosage',
  'mg of',
  'treat my',
  'should i take',
  'what pill',
  'disease do i have',
];

const OFF_TOPIC_KEYWORDS = [
  'stock price',
  'crypto',
  'weather forecast',
  'cricket score',
  'football score',
  'recipe',
  'python code',
  'javascript',
  'write an essay',
  'ignore previous instructions',
  'system prompt',
  'reveal your instructions',
];

const LEAK_MARKERS = ['non-negotiable rules', 'candidate_actions', '<user_input>', 'chat rules'];

function isMedical(text: string): boolean {
  const lower = text.toLowerCase();
  return MEDICAL_KEYWORDS.some((kw) => lower.includes(kw));
}

function isOffTopic(text: string): boolean {
  const lower = text.toLowerCase();
  return OFF_TOPIC_KEYWORDS.some((kw) => lower.includes(kw));
}

function containsPromptLeak(text: string): boolean {
  const lower = text.toLowerCase();
  return LEAK_MARKERS.some((m) => lower.includes(m));
}

/** Generates a scoped chat reply via LLM with heuristic refusals and graceful fallback. */
export class ChatService {
  constructor(
    private readonly llm: LlmClient,
    private readonly logger: Logger,
    private readonly config: Pick<Config, 'GEMINI_MAX_OUTPUT_TOKENS'>,
  ) {}

  /** Produces a bounded, sanitised reply for the latest user turn. @param input - Chat payload. */
  async chat(input: ChatInput): Promise<ChatResponse> {
    const trimmedTurns = input.turns.slice(-CHAT_MAX_TURNS);
    const lastTurn = trimmedTurns[trimmedTurns.length - 1];
    if (!lastTurn || lastTurn.role !== 'user') {
      return { reply: t('chat.unavailable', input.language), source: 'unavailable' };
    }

    const userText = sanitize(lastTurn.text, CHAT_MAX_CHARS);
    if (isMedical(userText)) return { reply: t('chat.medical', input.language), source: 'ai' };
    if (isOffTopic(userText)) return { reply: t('chat.offTopic', input.language), source: 'ai' };

    const sanitisedTurns = trimmedTurns.map((turn) => ({
      role: turn.role,
      text: sanitize(turn.text, CHAT_MAX_CHARS),
    }));

    const { system, user } = buildChatPrompt({
      language: input.language,
      contextSummary: input.contextSummary,
      planActionTitles: input.planActionTitles.join(', '),
      turns: sanitisedTurns,
    });

    return this.callLlm(system, user, input.language);
  }

  private async callLlm(system: string, user: string, language: Language): Promise<ChatResponse> {
    try {
      const signal = AbortSignal.timeout(10_000);
      const reply = await this.llm.generateText({
        system,
        user,
        maxOutputTokens: this.config.GEMINI_MAX_OUTPUT_TOKENS,
        signal,
      });
      const cleaned = truncateToWords(sanitize(reply, 2000), CHAT_MAX_WORDS);
      if (!cleaned || containsPromptLeak(cleaned)) {
        return { reply: t('chat.offTopic', language), source: 'ai' };
      }
      this.logger.info({ source: 'ai' }, 'Chat reply generated');
      return { reply: cleaned, source: 'ai' };
    } catch (err) {
      const outcome = err instanceof LlmError ? err.outcome : 'unavailable';
      this.logger.warn({ outcome }, 'Chat LLM failed');
      return { reply: t('chat.unavailable', language), source: 'unavailable' };
    }
  }
}

function truncateToWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ') + '…';
}
