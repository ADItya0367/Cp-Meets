export const styleLabel = (avg) => (avg == null ? null : avg >= 60 ? 'Driver' : avg <= 40 ? 'Listener' : 'Balanced');
// Fair-airtime matching: prefer partners whose usual share of the talking is similar, so a Listener is never paired with a Driver.
export const styleBonus = (a, b) => (a == null || b == null ? 0 : 0.9 * (1 - Math.min(1, Math.abs(a - b) / 40)));

const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r1 = (x) => Math.round(x * 10) / 10;

function windowStats(rows, mistakeDays, from, to) {
  const r = rows.filter((x) => x.day >= from && x.day <= to && x.words > 0);
  if (!r.length) return null;
  const S = (k) => r.reduce((a, x) => a + x[k], 0), words = S('words'), mins = Math.max(S('seconds'), 1) / 60;
  const m = mistakeDays.filter((d) => d >= from && d <= to).length;
  return { calls: r.length, words, wpm: r1(words / mins), fillers100: r1((S('fillers') / words) * 100), sentence: r1(words / Math.max(1, S('sentences'))), variety: Math.round((S('uniq') / words) * 100), mistakes100: r1((m / words) * 100),
    response: (() => { const x = r.filter((y) => y.react > 0); return x.length ? r1(x.reduce((a, y) => a + y.react, 0) / x.length / 1000) : null; })() };
}

// rows: [{day, seconds, words, fillers, sentences, uniq}], mistakeDays: ['YYYY-MM-DD'], today: 'YYYY-MM-DD'
export function fingerprint(rows, mistakeDays, today) {
  const recentFrom = addDays(today, -6), withData = rows.filter((x) => x.words > 0).sort((a, b) => (a.day < b.day ? -1 : 1));
  const recent = windowStats(rows, mistakeDays, recentFrom, today);
  let baseline = null;
  if (withData.length) { const first = withData[0].day, to = addDays(first, 6); if (to < recentFrom) baseline = windowStats(rows, mistakeDays, first, to); }
  const out = [];
  if (!recent) out.push('Make a call with captions on and we’ll measure your pace, filler words and sentence length.');
  else if (!baseline) out.push('Keep talking: after your first week, “Then vs Now” shows how you’ve improved.');
  else {
    const pct = (a, b) => Math.round(((a - b) / b) * 100);
    if (baseline.wpm > 0) { const p = pct(recent.wpm, baseline.wpm); if (Math.abs(p) >= 10) out.push(`You speak ${Math.abs(p)}% ${p > 0 ? 'faster' : 'slower'} than in your first week (${baseline.wpm} → ${recent.wpm} words a minute).`); }
    const fd = recent.fillers100 - baseline.fillers100;
    if (baseline.fillers100 > 0 && Math.abs(fd) >= 0.5 && Math.abs(pct(recent.fillers100, baseline.fillers100)) >= 15) out.push(`Filler words went ${fd < 0 ? 'down' : 'up'} from ${baseline.fillers100} to ${recent.fillers100} per 100 words.`);
    const sd = r1(recent.sentence - baseline.sentence);
    if (Math.abs(sd) >= 0.8) out.push(`Your sentences are ${Math.abs(sd)} words ${sd > 0 ? 'longer' : 'shorter'} than before.`);
    const vd = recent.variety - baseline.variety;
    if (Math.abs(vd) >= 3) out.push(`Your vocabulary is ${vd > 0 ? 'more' : 'less'} varied (${baseline.variety}% → ${recent.variety}% different words).`);
    const md = recent.mistakes100 - baseline.mistakes100;
    if (baseline.mistakes100 > 0 && Math.abs(md) >= 0.5 && Math.abs(pct(recent.mistakes100, baseline.mistakes100)) >= 15) out.push(`You make ${Math.abs(pct(recent.mistakes100, baseline.mistakes100))}% ${md < 0 ? 'fewer' : 'more'} mistakes per 100 words.`);
    if (baseline.response != null && recent.response != null) {
      const rd = r1(recent.response - baseline.response);
      if (Math.abs(rd) >= 0.4 && Math.abs(rd) / baseline.response >= 0.15) out.push(`You answer ${Math.abs(rd)} seconds ${rd < 0 ? 'faster' : 'slower'} than in your first week (${baseline.response}s → ${recent.response}s).`);
    }
    if (!out.length) out.push('Your numbers are steady. Try longer answers and new topics to push them further.');
  }
  return { recent, baseline, insights: out };
}

export const GOAL_TYPES = ['IELTS speaking', 'Job interview', 'College', 'Travel', 'Confidence'];

// The one thing to work on today, chosen from the learner's own measured numbers (most urgent first).
export function focusFor(recent) {
  if (!recent) return { id: 'start', title: 'Make your first measured call', detail: 'Keep captions on and speak for a few minutes. We’ll find your focus from your own numbers.', route: '/call' };
  if (recent.fillers100 > 6) return { id: 'fillers', title: 'Filler hunt', detail: 'Finish a call with fewer than 3 filler words per 100. Pause silently instead of saying “um”.', route: '/call' };
  if (recent.sentence < 7) return { id: 'sentences', title: 'Longer answers', detail: 'Aim for sentences of 10 words or more. Add “because”, “but” or “for example”.', route: '/call' };
  if (recent.mistakes100 > 3) return { id: 'accuracy', title: 'Accuracy', detail: 'Do your Fix-it cards, then say those corrected sentences in your next call.', route: '/fixit' };
  if (recent.response != null && recent.response > 3.5) return { id: 'speed', title: 'Faster replies', detail: 'Answer within two seconds, even with a short answer. Speed comes from not over-thinking.', route: '/call' };
  if (recent.variety < 40) return { id: 'words', title: 'Fresh words', detail: 'Use your Word Quest words in the next call to widen your vocabulary.', route: '/call' };
  return { id: 'stretch', title: 'Stretch yourself', detail: 'Join the Arena room and defend a side for five minutes.', route: '/(tabs)/rooms' };
}

export function buildPlan({ goal, today, talkedMin, due, reviewedToday, fixes, fixedToday, twisterDone, recent }) {
  const mins = goal?.minutes ?? 10, tasks = [{ id: 'talk', title: `Talk for ${mins} minutes`, route: '/(tabs)', goal: mins, progress: Math.min(mins, talkedMin) }];
  const rg = Math.min(10, due + reviewedToday); if (rg > 0) tasks.push({ id: 'review', title: `Review ${rg} word${rg === 1 ? '' : 's'}`, route: '/review', goal: rg, progress: Math.min(rg, reviewedToday) });
  const fg = Math.min(5, fixes + fixedToday); if (fg > 0) tasks.push({ id: 'fix', title: `Fix ${fg} of your mistakes`, route: '/fixit', goal: fg, progress: Math.min(fg, fixedToday) });
  tasks.push({ id: 'twister', title: 'Say today’s tongue twister', route: '/twister', goal: 1, progress: twisterDone ? 1 : 0 });
  for (const t of tasks) t.done = t.progress >= t.goal;
  const daysLeft = goal?.date ? Math.round((Date.parse(goal.date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5) : null;
  let note;
  if (!goal) note = 'Set a goal and a date to get a countdown and a plan that adapts to you.';
  else if (daysLeft === null) note = 'No date set. Add one to get a countdown.';
  else if (daysLeft < 0) note = 'Your date has passed. Set a new goal when you’re ready.';
  else if (daysLeft === 0) note = 'Today is the day. Warm up, then trust your practice.';
  else if (daysLeft <= 7) note = `${daysLeft} day${daysLeft === 1 ? '' : 's'} to go. Final week: rehearse in the Studio room.`;
  else if (daysLeft <= 30) note = `${daysLeft} days to go. Steady daily practice beats cramming.`;
  else note = `${daysLeft} days to go.`;
  return { daysLeft: daysLeft !== null && daysLeft < 0 ? null : daysLeft, note, tasks, focus: focusFor(recent), done: tasks.filter((t) => t.done).length, total: tasks.length };
}
