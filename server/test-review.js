import { schedule, blank } from './srs.js';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 10000);
// --- pure scheduling logic
const T = 1_000_000, D = 864e5;
let c = { reps: 0, ivl: 0, ease: 2.5 }, seq = [];
for (let i = 0; i < 3; i++) { const n = schedule(c, 'good', T); seq.push(n.ivl); c = n; }
if (seq.join() !== '1,3,8') fail('good intervals ' + seq); ok('"Good" spaces reviews 1, 3, then 8 days');
const ag = schedule({ reps: 5, ivl: 20, ease: 2.5 }, 'again', T); if (ag.reps !== 0 || ag.due !== T + 600000 || ag.ease !== 2.3) fail('again ' + JSON.stringify(ag)); ok('"Again" resets the word, returns in 10 min, lowers ease');
const ez = schedule({ reps: 0, ivl: 0, ease: 2.5 }, 'easy', T); if (ez.ivl !== 4 || ez.ease !== 2.65 || ez.due !== T + 4 * D) fail('easy'); ok('"Easy" on a new word waits 4 days');
if (schedule({ reps: 0, ivl: 0, ease: 1.3 }, 'again', T).ease !== 1.3) fail('ease floor'); ok('ease never drops below 1.3');
if (blank('I am passionate about it', 'passionate') !== 'I am _____ about it' || blank('Passionate people win', 'passionate') !== '_____ people win' || blank('nothing here', 'passionate') !== null || blank('a (b) c', '(b)') === undefined) fail('blank'); ok('sentences are blanked (case-insensitive, safe with symbols)');
// --- API
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const tag = Date.now(), reg = async (n) => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}${tag}@t.com`, password: 'secret1', name: n })).json;
const A = await reg('Rev'), B = await reg('Other');
await call('/words', 'POST', { word: 'passionate', context: 'I am passionate about it' }, A.token);
await call('/words', 'POST', { word: 'tournament', context: '' }, A.token);
let r = (await call('/review', 'GET', null, A.token)).json;
if (r.due !== 2 || r.cards.length !== 2) fail('due ' + JSON.stringify(r)); const p = r.cards.find((x) => x.word === 'passionate'), t = r.cards.find((x) => x.word === 'tournament');
if (p.sentence !== 'I am _____ about it' || !p.cloze || t.cloze || t.sentence !== null) fail('cloze flags'); ok('new words are due, with a fill-in-the-blank when we have the sentence');
const xp0 = (await call('/progress', 'GET', null, A.token)).json; if (xp0.due !== 2) fail('progress due');
if ((await call('/review', 'POST', { id: p.id, grade: 'wow' }, A.token)).status !== 400) fail('bad grade'); ok('invalid grade rejected');
if ((await call('/review', 'POST', { id: p.id, grade: 'good' }, B.token)).status !== 404) fail('other user'); ok('cannot review someone else’s word');
const g = (await call('/review', 'POST', { id: p.id, grade: 'good' }, A.token)).json; if (g.days !== 1 || g.due !== 1) fail('good ' + JSON.stringify(g)); ok('after "Good" the word leaves today’s queue (back in 1 day)');
const a = (await call('/review', 'POST', { id: t.id, grade: 'again' }, A.token)).json; if (a.due !== 0) fail('again due ' + JSON.stringify(a)); ok('"Again" words wait 10 minutes');
r = (await call('/review', 'GET', null, A.token)).json; if (r.due !== 0 || r.cards.length) fail('queue not empty'); ok('queue is empty after reviewing');
const xp1 = (await call('/progress', 'GET', null, A.token)).json; if (xp1.xp - xp0.xp !== 2 || xp1.due !== 0) fail('xp ' + (xp1.xp - xp0.xp)); ok('a due word graded Good earns +2 XP; Again earns none');
await call('/review', 'POST', { id: p.id, grade: 'good' }, A.token); await call('/review', 'POST', { id: p.id, grade: 'easy' }, A.token);
if ((await call('/progress', 'GET', null, A.token)).json.xp !== xp1.xp) fail('xp farming'); ok('grading a word that is not due again earns nothing (no XP farming)');
const lb = (await call('/leaderboard', 'GET', null, A.token)).json; if (lb.you.xp !== xp1.xp) fail('lb xp ' + lb.you.xp + ' vs ' + xp1.xp); ok('review XP counts on the weekly leaderboard');
console.log('ALL REVIEW TESTS PASSED'); process.exit(0);
