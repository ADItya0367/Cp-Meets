import { io } from 'socket.io-client';
import { fingerprint, styleBonus, styleLabel } from './growth.js';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 20000);
// ---------- pure logic: Fluency Fingerprint
const today = '2026-12-19';
const row = (day, o) => ({ day, seconds: 600, words: 600, fillers: 48, sentences: 100, uniq: 240, ...o });
let fp = fingerprint([], [], today); if (fp.recent || !/captions/.test(fp.insights[0])) fail('empty'); ok('no data: asks for a call with captions');
fp = fingerprint([row('2026-12-18', {})], [], today); if (fp.baseline || !/first week/.test(fp.insights[0])) fail('one week'); ok('first week: explains when Then vs Now unlocks');
const old = [row('2026-11-01', {}), row('2026-11-03', {})];                                   // 60 wpm, 8 fillers/100, 6 words/sentence, 40% variety
const now = [row('2026-12-17', { words: 900, fillers: 27, sentences: 100, uniq: 450 })];      // 90 wpm, 3 fillers/100, 9 words/sentence, 50% variety
fp = fingerprint([...old, ...now], ['2026-11-02', '2026-11-02', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-11-03', '2026-12-17'], today);
const txt = fp.insights.join(' | ');
if (!fp.baseline || fp.baseline.wpm !== 60 || fp.recent.wpm !== 90) fail('windows ' + JSON.stringify([fp.baseline, fp.recent]));
for (const want of ['50% faster', 'Filler words went down from 8 to 3', 'longer', 'more varied', 'fewer mistakes']) if (!txt.includes(want)) fail('missing "' + want + '" in ' + txt);
ok('Then vs Now: ' + fp.insights.length + ' insights (pace, fillers, sentences, vocabulary, mistakes)');
fp = fingerprint([...old, row('2026-12-17', {})], [], today); if (!/steady/.test(fp.insights.join())) fail('steady'); ok('unchanged numbers give an honest "steady" message');
if (styleLabel(80) !== 'Driver' || styleLabel(20) !== 'Listener' || styleLabel(50) !== 'Balanced' || styleLabel(null) !== null) fail('labels'); ok('speaking style labels');
if (!(styleBonus(80, 75) > styleBonus(80, 20)) || styleBonus(80, 20) !== 0 || styleBonus(null, 50) !== 0) fail('bonus'); ok('similar talkers score higher; unknown style is neutral');
// ---------- API
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no ' + ev)), ms); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
const tag = Date.now(), reg = async (n) => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}${tag}@t.com`, password: 'secret1', name: n })).json;
const [A, B, C] = [await reg('Aria'), await reg('Bo'), await reg('Cleo')];
// Fix-it loop
const moments = [{ type: 'Grammar', before: 'She don’t like it very much at all', after: 'She doesn’t like it very much at all' }, { type: 'Word choice', before: 'It was very good', after: 'It was excellent' }, { type: 'Grammar', before: 'same', after: 'Same' }];
const base = { peer: 'x', seconds: 300, score: 80, metrics: { words: 200, fillers: 6, sentences: 25, uniq: 90, share: 80 }, moments };
let r = (await call('/calls', 'POST', base, A.token)).json; if (r.mistakesSaved !== 2) fail('saved ' + r.mistakesSaved); ok('2 real mistakes saved (a case-only change is ignored)');
r = (await call('/calls', 'POST', { ...base, metrics: { ...base.metrics, share: 80 } }, A.token)).json; if (r.mistakesSaved !== 0) fail('dedupe'); ok('the same mistake is not saved twice');
let fx = (await call('/fixit', 'GET', null, A.token)).json; if (fx.due !== 2 || fx.cards.length !== 2 || fx.cards.some((c) => 'after' in c)) fail('fixit list ' + JSON.stringify(fx)); ok('Fix-it cards show the mistake and never reveal the answer');
const c1 = fx.cards.find((c) => c.before.startsWith('She')), c2 = fx.cards.find((c) => c.before.startsWith('It'));
const xp0 = (await call('/progress', 'GET', null, A.token)).json.xp;
let a = (await call('/fixit', 'POST', { id: c1.id, answer: 'She doesn’t like it very much at all' }, A.token)).json; if (!a.passed) fail('correct answer ' + JSON.stringify(a)); ok('correct fix passes (curly or straight apostrophes both work)');
a = (await call('/fixit', 'POST', { id: c2.id, answer: 'It was very good' }, A.token)).json; if (a.passed || a.correct !== 'It was excellent') fail('repeat mistake'); ok('repeating the mistake fails, and the correct sentence is revealed');
const xp1 = (await call('/progress', 'GET', null, A.token)).json; if (xp1.xp - xp0 !== 3) fail('xp ' + (xp1.xp - xp0)); ok('a fixed mistake earns +3 XP; a failed one earns nothing');
await call('/fixit', 'POST', { id: c1.id, answer: 'She doesn’t like it very much at all' }, A.token);
if ((await call('/progress', 'GET', null, A.token)).json.xp !== xp1.xp) fail('farming'); ok('re-answering a card that is not due earns nothing');
if ((await call('/fixit', 'POST', { id: c1.id, answer: 'x' }, B.token)).status !== 404) fail('other user'); ok('cannot answer someone else’s card');
const fpA = (await call('/fingerprint', 'GET', null, A.token)).json;
if (!fpA.recent || fpA.recent.wpm !== 40 || fpA.recent.fillers100 !== 3 || fpA.recent.sentence !== 8 || fpA.recent.variety !== 45) fail('fp api ' + JSON.stringify(fpA.recent)); ok('fingerprint API: 40 words a minute, 3 fillers per 100 words, 8-word sentences, 45% variety');
if (fpA.style.label !== 'Driver' || fpA.style.avg !== 80) fail('style ' + JSON.stringify(fpA.style)); ok('speaking style learned from past calls: Aria is a Driver (80%)');
if (!/first week/.test(fpA.insights[0])) fail('insight'); ok('new users are told when Then vs Now unlocks');
// Fair-airtime matching
for (const [u, sh] of [[B, 75], [C, 20]]) for (let i = 0; i < 2; i++) await call('/calls', 'POST', { peer: 'x', seconds: 60, metrics: { words: 50, share: sh } }, u.token);
if ((await call('/me', 'GET', null, C.token)).json.stats.style.label !== 'Listener') fail('listener'); ok('Cleo is a Listener (20%)');
await call('/block', 'POST', { userId: C.user.id }, B.token); // so B and C cannot match each other while both wait
const conn = async (u) => { const s = io(U, { auth: { token: u.token } }); await once(s, 'connect'); return s; };
const [sa, sb, sc] = [await conn(A), await conn(B), await conn(C)];
let cMatched = false; sc.on('matched', () => (cMatched = true));
sc.emit('find', { mood: 'Chill' }); await new Promise((r) => setTimeout(r, 200)); sb.emit('find', { mood: 'Chill' }); await new Promise((r) => setTimeout(r, 200));
sa.emit('find', { mood: 'Chill' });
const m = await once(sa, 'matched'); await new Promise((r) => setTimeout(r, 300));
if (m.peer.userId !== B.user.id || cMatched) fail('matched with ' + m.peer.name); ok('Aria (Driver) is matched with Bo (similar), not Cleo (Listener) who was waiting longer');
console.log('ALL GROWTH TESTS PASSED'); process.exit(0);
