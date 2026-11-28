// Tracer matcher (plan 0003): word overlap with each fact's trigger questions. The real gate replaces
// this with embedding similarity (docs/modules/gate-engine.md) behind the same decide() signature.
const stopWords = new Set(
  'a an and any anything are be been but by can could did do does else for from had has have how i if in is it its me more my of on or so tell than that the there this to was we were what when where which who why will with would you your about some ever'.split(
    ' ',
  ),
);
const suffixes = ['ing', 'ed', 'es', 's', 'ly', 'er'];

export function stems(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word))
    .map((word) => {
      const suffix = suffixes.find((s) => word.endsWith(s) && word.length - s.length >= 3);
      return (suffix ? word.slice(0, -suffix.length) : word).slice(0, 4);
    });
}

const sameStem = (a: string, b: string) => a.startsWith(b) || b.startsWith(a);

/** Best overlap (0–1) between the utterance and any one trigger question. */
export function triggerScore(utterance: string, triggers: string[]): number {
  const said = stems(utterance);
  return Math.max(
    0,
    ...triggers.map((trigger) => {
      const wanted = stems(trigger);
      if (wanted.length === 0) return 0;
      return wanted.filter((stem) => said.some((s) => sameStem(s, stem))).length / wanted.length;
    }),
  );
}
