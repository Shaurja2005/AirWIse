/** Ask AirWise chat component — role="log", 500-char cap, Enter to send, safe textContent. */
import { sendChat, type ChatTurn } from '../api.js';
import { announce, createElement, qs, setAttr, setText } from '../dom.js';
import type { Store } from '../state.js';

const MAX_CHARS = 500;

interface ChatDeps {
  output: HTMLElement;
  input: HTMLTextAreaElement;
  counter: HTMLElement;
  form: HTMLFormElement;
  turns: ChatTurn[];
  store: Store;
}

/**
 * Mounts chat behaviour onto `#chat-section` once a plan is ready.
 * @param container - `#chat-section` element.
 * @param store - App store.
 */
export function mountChat(container: HTMLElement, store: Store): void {
  const output = qs<HTMLElement>('#chat-output', container);
  const form = qs<HTMLFormElement>('#chat-form', container);
  const input = qs<HTMLTextAreaElement>('#chat-input', container);
  if (!output || !form || !input) return;

  const counter = createElement(
    'p',
    { id: 'chat-counter', class: 'char-counter' },
    `0 / ${MAX_CHARS}`,
  );
  input.setAttribute('aria-describedby', 'chat-counter');
  input.after(counter);

  const deps: ChatDeps = { output, input, counter, form, turns: [], store };
  wireInputHandlers(deps);
  wireSubmitHandler(deps);
  store.subscribe((state) => setAttr(output, 'lang', state.lang));
}

function wireInputHandlers({ input, counter, form }: ChatDeps): void {
  input.addEventListener('input', () => setText(counter, `${input.value.length} / ${MAX_CHARS}`));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
}

function wireSubmitHandler(deps: ChatDeps): void {
  let controller: AbortController | null = null;
  deps.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = deps.input.value.trim();
    const state = deps.store.getState();
    if (!text || !state.location || !state.plan) return;

    deps.turns.push({ role: 'user', text });
    appendTurn(deps.output, 'user', text);
    deps.input.value = '';
    setText(deps.counter, `0 / ${MAX_CHARS}`);

    const submitBtn = qs<HTMLButtonElement>('button[type="submit"]', deps.form);
    if (submitBtn) setAttr(submitBtn, 'disabled', '');

    controller?.abort();
    controller = new AbortController();
    await dispatchChatTurn(deps, controller.signal, submitBtn);
  });
}

function buildChatPayload(deps: ChatDeps) {
  const state = deps.store.getState();
  if (!state.location || !state.plan) return null;
  const p = state.plan;
  const titles = [
    ...p.routine.morning,
    ...p.routine.daytime,
    ...p.routine.evening,
    ...p.indoor,
    ...p.sustainable,
  ].map((i) => i.title);
  return {
    location: {
      lat: state.location.lat,
      lon: state.location.lon,
      label: state.location.name,
      countryCode: state.location.countryCode,
      timezone: state.location.timezone,
    },
    profile: state.profile,
    language: state.lang,
    planActionTitles: titles.slice(0, 14),
    turns: deps.turns.slice(-6),
    standard: state.standard,
  };
}

async function dispatchChatTurn(
  deps: ChatDeps,
  signal: AbortSignal,
  submitBtn: HTMLButtonElement | null,
): Promise<void> {
  const payload = buildChatPayload(deps);
  if (!payload) return;
  try {
    const res = await sendChat(payload, signal);
    deps.turns.push({ role: 'assistant', text: res.reply });
    appendTurn(deps.output, 'assistant', res.reply);
    announce('Assistant replied.');
  } catch (err) {
    appendTurn(
      deps.output,
      'assistant',
      err instanceof Error ? err.message : 'Assistant is unavailable right now.',
    );
  } finally {
    submitBtn?.removeAttribute('disabled');
  }
}

function appendTurn(output: HTMLElement, role: 'user' | 'assistant', text: string): void {
  const p = createElement('p', { class: `chat-msg chat-msg--${role}` });
  p.append(
    createElement('strong', {}, role === 'user' ? 'You: ' : 'AirWise: '),
    document.createTextNode(text),
  );
  output.append(p);
}
