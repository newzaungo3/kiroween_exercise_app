/**
 * Side_Rule matcher for tests. Written on its own, not shared with any source module.
 * A Side_Word is the whole word "left" or "right" in any letter case. It obeys the
 * Side_Rule only when "your " (any letter case, one space) comes directly before it.
 */
const sideWord = /(?<![\p{L}\p{N}_])(?:left|right)(?![\p{L}\p{N}_])/giu;

/** Every Side_Word in `text` that does not directly follow "your ", in text order. */
export function sideRuleBreaks(text: string): string[] {
  const breaks: string[] = [];
  for (const match of text.matchAll(sideWord)) {
    const start = match.index ?? 0;
    const before = text.slice(Math.max(0, start - 5), start).toLowerCase();
    if (before !== 'your ') breaks.push(match[0]);
  }
  return breaks;
}
