/** Ask AirWise chat component — role="log", 500-char cap, Enter to send, safe textContent. */
import { sendChat, type ChatTurn } from '../api.js';
import { announce, createElement, qs, setAttr, setText } from '../dom.js';
import type { Store } from '../state.js';

const MAX_CHARS = 500;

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

  const counter = createElement('p', { id: 'chat-counter', class: 'char-counter' }, `0 / ${MAX_CHARS}`);
  input.setAttribute('aria-describedby', 'chat-counter');
  input.after(counter);

  const turns: ChatTurn[] = [];
  let controller: AbortController | null = null;

  input.addEventListener('input', () => {
    setText(counter, `${input.value.length} / ${MAX_CHARS}`);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    const state = store.getState();
    if (!text || !state.location || !state.plan) return;

    turns.push({ role: 'user', text });
    appendTurn(output, 'user', text);
    input.value = '';
    setText(counter, `0 / ${MAX_CHARS}`);

    const submitBtn = qs<HTMLButtonElement>('button[type="submit"]', form);
    if (submitBtn) setAttr(submitBtn, 'disabled', '');

    controller?.abort();
    controller = new AbortController();
    try {
      const titles = [
        ...state.plan.routine.morning, ...state.plan.routine.daytime,
        ...state.plan.routine.evening, ...state.plan.indoor, ...state.plan.sustainable,
      ].map((i) => i.title);
      const res = await sendChat({
        location: { lat: state.location.lat, lon: state.location.lon, label: state.location.name, countryCode: state.location.countryCode, timezone: state.location.timezone },
        profile: state.profile,
        language: state.lang,
        planActionTitles: titles.slice(0, 14),
        turns: turns.slice(-6),
        standard: state.standard,
      }, controller.signal);
      turns.push({ role: 'assistant', text: res.reply });
      appendTurn(output, 'assistant', res.reply);
      announce('Assistant replied.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant is unavailable right now.';
      appendTurn(output, 'assistant', msg);
    } finally {
      submitBtn?.removeAttribute('disabled');
    }
  });

  store.subscribe((state) => {
    setAttr(output, 'lang', state.lang);
  });
}

function appendTurn(output: HTMLElement, role: 'user' | 'assistant', text: string): void {
  const p = createElement('p', { class: `chat-msg chat-msg--${role}` });
  const prefix = createElement('strong', {}, role === 'user' ? 'You: ' : 'AirWise: ');
  const body = document.createTextNode(text);
  p.append(prefix, body);
  output.append(p);
}
