/** DOM utility helpers — never use innerHTML. */

/**
 * Sets text content safely.
 * @param el - Target element.
 * @param text - Plain text to set.
 */
export function setText(el: Element, text: string): void {
  el.textContent = text;
}

/**
 * Sets an attribute on an element.
 * @param el - Target element.
 * @param name - Attribute name.
 * @param value - Attribute value.
 */
export function setAttr(el: Element, name: string, value: string): void {
  el.setAttribute(name, value);
}

/**
 * Shows an element by removing the hidden attribute.
 * @param el - Target element.
 */
export function show(el: HTMLElement): void {
  el.removeAttribute('hidden');
}

/**
 * Hides an element by setting the hidden attribute.
 * @param el - Target element.
 */
export function hide(el: HTMLElement): void {
  el.setAttribute('hidden', '');
}

/**
 * Queries for a single element, typed.
 * @param sel - CSS selector.
 * @param root - Optional root element (defaults to document).
 */
export function qs<T extends Element>(sel: string, root: Element | Document = document): T | null {
  return root.querySelector<T>(sel);
}

/**
 * Queries for all matching elements, typed.
 * @param sel - CSS selector.
 * @param root - Optional root element (defaults to document).
 */
export function qsAll<T extends Element>(sel: string, root: Element | Document = document): T[] {
  return Array.from(root.querySelectorAll<T>(sel));
}

/**
 * Creates an element with optional attributes and text content.
 * @param tag - HTML tag name.
 * @param attrs - Optional attribute key-value pairs.
 * @param text - Optional text content.
 */
export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string>,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
  }
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * Announces a message to an aria-live region.
 * @param message - Text to announce.
 */
export function announce(message: string): void {
  const live = document.getElementById('status-live');
  if (!live) return;
  live.textContent = '';
  // Double-rAF ensures the DOM mutation triggers a live-region announcement.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      live.textContent = message;
    });
  });
}
