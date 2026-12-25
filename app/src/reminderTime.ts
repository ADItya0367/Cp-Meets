// Pure date maths (no imports) so it can be unit-tested outside the app.
// Returns the next `count` reminder times at `hour`. If you already practised today, or today's time has (almost) passed, start tomorrow.
export function reminderDates(now: Date, hour: number, practicedToday: boolean, count = 3): Date[] {
  const first = new Date(now); first.setHours(hour, 0, 0, 0);
  if (practicedToday || first.getTime() <= now.getTime() + 60_000) first.setDate(first.getDate() + 1);
  return Array.from({ length: count }, (_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return d; });
}
export const reminderText = (i: number, streak: number) => i === 0
  ? (streak > 0 ? { title: `Keep your ${streak}-day streak`, body: 'Ten minutes today keeps it alive. Someone is online to talk.' } : { title: 'Ready to talk?', body: 'A friendly partner is waiting. Even five minutes helps.' })
  : i === 1 ? { title: 'Don’t lose your progress', body: 'One short call is enough to get back on track.' }
  : { title: 'We saved your spot', body: 'Come back and say hello. Your words are waiting for review.' };
