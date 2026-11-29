/** Prompt sanitizer — strips injection-ready content before including user data in prompts. */

/**
 * Normalises and sanitises a user-supplied text string.
 * Strips control characters, neutralises delimiter tokens, collapses whitespace, and caps length.
 * @param text - Raw user input.
 * @param maxLength - Maximum length after sanitisation (default 500).
 */
export function sanitize(text: string, maxLength = 500): string {
  let s = text.normalize('NFKC');

  // Strip control characters (C0/C1 blocks) and bidi override characters.
  // Using String.fromCharCode ranges to avoid triggering the no-control-regex lint rule.
  // Ranges stripped: C0 (0x00–0x08), 0x0B, 0x0C, 0x0E–0x1F, C1 (0x7F–0x9F), and bidi/ZWNJ chars.
  const c = String.fromCharCode;
  const controlRange =
    `${c(0)}-${c(8)}${c(0xb)}${c(0xc)}${c(0xe)}-${c(0x1f)}${c(0x7f)}-${c(0x9f)}` +
    `${c(0x200b)}-${c(0x200f)}${c(0x2028)}${c(0x2029)}${c(0xfeff)}${c(0x202a)}-${c(0x202e)}`;
  s = s.replace(new RegExp(`[${controlRange}]`, 'g'), '');

  // Neutralise prompt injection delimiter tokens
  s = s.replace(/<user_input>/gi, '[input]');
  s = s.replace(/<\/user_input>/gi, '[/input]');
  s = s.replace(/```/g, "'''");

  // Redact lines that look like role markers (prompt injection attempt)
  s = s
    .split('\n')
    .map((line) => {
      const lower = line.trimStart().toLowerCase();
      if (
        lower.startsWith('system:') ||
        lower.startsWith('assistant:') ||
        lower.startsWith('developer:')
      ) {
        return '[redacted]:' + line.slice(line.indexOf(':') + 1);
      }
      return line;
    })
    .join('\n');

  // Collapse multiple whitespace runs and trim
  s = s
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Cap length
  if (s.length > maxLength) {
    s = s.slice(0, maxLength);
  }

  return s;
}

/**
 * Returns true when the text contains digits followed by units not in the allowed set.
 * Used to detect ungrounded numbers in LLM output.
 * @param text - Text to scan.
 * @param allowedNumbers - Set of number strings from the context (e.g. {"85", "15"}).
 */
export function containsUngroundedNumbers(text: string, allowedNumbers: Set<string>): boolean {
  const pattern = /(\d+(?:\.\d+)?)\s*(%|kg|µg|AQI|times|x\b)/gi;
  for (const match of text.matchAll(pattern)) {
    const num = match[1];
    if (num && !allowedNumbers.has(num)) return true;
  }
  return false;
}
