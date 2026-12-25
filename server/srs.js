const DAY = 864e5;
// Simplified SM-2. grade: 'again' | 'good' | 'easy'. card: { reps, ivl (days), ease }
export function schedule(card, grade, now = Date.now()) {
  let { reps = 0, ivl = 0, ease = 2.5 } = card;
  if (grade === 'again') return { reps: 0, ivl: 0, ease: Math.max(1.3, +(ease - 0.2).toFixed(2)), due: now + 10 * 60000 };
  if (grade === 'easy') { ease = +(ease + 0.15).toFixed(2); ivl = reps === 0 ? 4 : Math.round(Math.max(ivl, 1) * ease * 1.3); }
  else ivl = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(ivl * ease);
  return { reps: reps + 1, ivl, ease, due: now + ivl * DAY };
}
// Turns "I am passionate about it" + "passionate" into "I am _____ about it" (null if the word isn't in the sentence)
export function blank(context, word) {
  if (!context || !word) return null;
  const re = new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
  return re.test(context) ? context.replace(re, '_____') : null;
}
