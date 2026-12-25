export type Moment = { at: number; type: string; before: string; after: string };

const PAST: Record<string, string> = { go: 'went', eat: 'ate', see: 'saw', meet: 'met', play: 'played', watch: 'watched', have: 'had', do: 'did', make: 'made', buy: 'bought', take: 'took' };
const RULES: { type: string; re: RegExp; when?: RegExp; fix: (x: string, m: RegExpMatchArray) => string; tip: string }[] = [
  { type: 'Grammar', re: /\bI (go|eat|see|meet|play|watch|have|do|make|buy|take)\b/i, when: /\b(yesterday|last (night|week|month|year)|ago)\b/i, fix: (x, m) => x.replace(m[0], 'I ' + PAST[m[1].toLowerCase()]), tip: 'Use the past tense for “yesterday” or “last week”.' },
  { type: 'Grammar', re: /\bi am agree\b/i, fix: (x) => x.replace(/i am agree/i, 'I agree'), tip: 'Say “I agree”, not “I am agree”.' },
  { type: 'Grammar', re: /\b(he|she|it) (don’t|don't)\b/i, fix: (x, m) => x.replace(m[0], m[1] + ' doesn’t'), tip: 'With he, she and it, use “doesn’t”.' },
  { type: 'Grammar', re: /\bmore better\b/i, fix: (x) => x.replace(/more better/i, 'better'), tip: '“Better” is already comparative.' },
  { type: 'Word choice', re: /\bvery good\b/i, fix: (x) => x.replace(/very good/i, 'excellent'), tip: 'Try a stronger word: “excellent”.' },
  { type: 'Word choice', re: /\bvery bad\b/i, fix: (x) => x.replace(/very bad/i, 'terrible'), tip: 'Try a stronger word: “terrible”.' },
  { type: 'Word choice', re: /\bi like\b/i, fix: (x) => x.replace(/i like/i, 'I really enjoy'), tip: 'Instead of “I like”, try “I really enjoy” or “I’m passionate about”.' },
];

export const wc = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export function coach(text: string, at: number): { tip: string | null; moment: Moment | null } {
  for (const r of RULES) {
    const m = text.match(r.re);
    if (m && (!r.when || r.when.test(text))) return { tip: r.tip, moment: { at, type: r.type, before: text, after: r.fix(text, m) } };
  }
  if (wc(text) < 4) return { tip: 'Try a longer sentence. Add “because” or “but” to explain more.', moment: null };
  return { tip: null, moment: null };
}

export function clarityScore(spoke: number, issues: number, words: number): number | null {
  if (!spoke) return null;
  return Math.max(40, Math.min(98, Math.round(92 - issues * 9 + Math.min(6, words / 10))));
}

// Hesitation / filler phrases we count for the Fluency Fingerprint ("like" is left out on purpose: too often a normal word).
const FILLERS = /\b(um+|uh+|er+m?|hmm+|you know|i mean|basically|actually|literally|kind of|sort of)\b/gi;
export const fillerCount = (t: string) => (t.match(FILLERS) ?? []).length;
