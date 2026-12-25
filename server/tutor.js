const PAST = { go: 'went', eat: 'ate', see: 'saw', meet: 'met', play: 'played', watch: 'watched', have: 'had', do: 'did', make: 'made', buy: 'bought', take: 'took' };
export const RULES = [
  { type: 'Grammar', re: /\bI (go|eat|see|meet|play|watch|have|do|make|buy|take)\b/i, when: /\b(yesterday|last (night|week|month|year)|ago)\b/i, fix: (x, m) => x.replace(m[0], 'I ' + PAST[m[1].toLowerCase()]), tip: 'Use the past tense for “yesterday” or “last week”.' },
  { type: 'Grammar', re: /\bi am agree\b/i, fix: (x) => x.replace(/i am agree/i, 'I agree'), tip: 'Say “I agree”, not “I am agree”.' },
  { type: 'Grammar', re: /\b(he|she|it) (don’t|don't)\b/i, fix: (x, m) => x.replace(m[0], m[1] + ' doesn’t'), tip: 'With he, she and it, use “doesn’t”.' },
  { type: 'Grammar', re: /\bmore better\b/i, fix: (x) => x.replace(/more better/i, 'better'), tip: '“Better” is already comparative.' },
  { type: 'Word choice', re: /\bvery good\b/i, fix: (x) => x.replace(/very good/i, 'excellent'), tip: 'A stronger word: “excellent”.' },
  { type: 'Word choice', re: /\bi like\b/i, fix: (x) => x.replace(/i like/i, 'I really enjoy'), tip: 'Try “I really enjoy” instead of “I like”.' },
];
const QS = ['What did you do today?', 'What is a goal you have this month?', 'Tell me about a place you would love to visit.', 'What do you enjoy doing with your friends?', 'Why did you choose your course?'];

export function fallback(text, turn) {
  const q = QS[turn % QS.length];
  for (const r of RULES) {
    const m = text.match(r.re);
    if (m && (!r.when || r.when.test(text))) return `Nice try! A small fix: “${r.fix(text, m)}”. ${r.tip} ${q}`;
  }
  if (text.trim().split(/\s+/).length < 4) return `Good start. Try a longer sentence, for example with “because”. ${q}`;
  return `Well said! Your sentence sounds clear. ${q}`;
}

export const LANGS = ['English', 'Hindi', 'Spanish', 'Arabic', 'Portuguese', 'Bengali', 'French', 'Indonesian'];
const langNote = (lang) => (LANGS.includes(lang) && lang !== 'English' ? ` The student's first language is ${lang}. After your English reply, add one short line in ${lang}, in simple words, that explains the correction (skip that line when there was no mistake). That line may go over the word limit.` : '');
const baseSystem = (u) => `You are Cody, a warm English speaking tutor inside the Cp Talks app. The student is ${u.name}, level: ${u.level}. Keep every reply under 60 words and use plain text, no markdown. If the student's last message has a mistake, give the corrected sentence once with a one-line reason, then continue the conversation with one question. Use simple words for beginners. Never lecture.`;

export async function tutorReply(user, msgs) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    try {
      const r = await fetch(process.env.ANTHROPIC_URL || 'https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.TUTOR_MODEL || 'claude-sonnet-5-5', max_tokens: 400, system: baseSystem(user) + langNote(user.lang), messages: msgs }),
      });
      if (r.ok) {
        const j = await r.json();
        const t = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
        if (t) return { reply: t, source: 'ai' };
      } else console.error('tutor API status', r.status);
    } catch (e) { console.error('tutor API error', e.message); }
  }
  return { reply: fallback(msgs[msgs.length - 1].content, msgs.length), source: 'basic' };
}
