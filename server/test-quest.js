import { buildPlan, focusFor, fingerprint } from './growth.js';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 15000);
// ---------- pure logic
const base = { goal: null, today: '2026-12-19', talkedMin: 0, due: 0, reviewedToday: 0, fixes: 0, fixedToday: 0, twisterDone: false, recent: null };
let p = buildPlan(base);
if (p.tasks.map((t) => t.id).join() !== 'talk,twister' || p.tasks[0].goal !== 10 || p.focus.id !== 'start' || !/Set a goal/.test(p.note)) fail('empty plan ' + JSON.stringify(p)); ok('no goal, no data: simple plan, 10 min default, "make your first call" focus');
p = buildPlan({ ...base, goal: { type: 'IELTS speaking', date: '2026-12-26', minutes: 20 }, due: 12, fixes: 3, recent: { fillers100: 8, sentence: 5, mistakes100: 4, response: 4, variety: 30 } });
if (p.tasks.map((t) => t.id).join() !== 'talk,review,fix,twister' || p.tasks[0].goal !== 20 || p.tasks[1].goal !== 10 || p.tasks[2].goal !== 3) fail('tasks ' + JSON.stringify(p.tasks)); ok('plan adds review (max 10) and fix tasks only when there is work');
if (p.daysLeft !== 7 || !/Final week/.test(p.note) || p.focus.id !== 'fillers') fail('week ' + p.daysLeft + p.note + p.focus.id); ok('7 days out: "final week" note; fillers are the most urgent focus');
const order = [[{ fillers100: 2, sentence: 5, mistakes100: 9, response: 9, variety: 10 }, 'sentences'], [{ fillers100: 2, sentence: 9, mistakes100: 9, response: 9, variety: 10 }, 'accuracy'], [{ fillers100: 2, sentence: 9, mistakes100: 1, response: 5, variety: 10 }, 'speed'], [{ fillers100: 2, sentence: 9, mistakes100: 1, response: 2, variety: 30 }, 'words'], [{ fillers100: 2, sentence: 9, mistakes100: 1, response: null, variety: 60 }, 'stretch']];
for (const [r, want] of order) if (focusFor(r).id !== want) fail('focus ' + want + ' got ' + focusFor(r).id); ok('focus priority: fillers > short sentences > mistakes > slow replies > vocabulary > stretch');
p = buildPlan({ ...base, goal: { type: 'Travel', date: '2026-12-10', minutes: 10 } }); if (p.daysLeft !== null || !/passed/.test(p.note)) fail('past date'); ok('a goal date in the past is handled kindly');
p = buildPlan({ ...base, talkedMin: 12, due: 0, reviewedToday: 6, twisterDone: true, goal: { type: 'College', date: null, minutes: 10 } });
if (p.done !== 3 || p.total !== 3 || p.tasks.find((t) => t.id === 'review').goal !== 6) fail('done ' + JSON.stringify(p.tasks)); ok('finished tasks stay on the list, ticked off (3 of 3)');
const rows = (react) => [{ day: '2026-11-01', seconds: 600, words: 600, fillers: 20, sentences: 80, uniq: 250, react: react[0] }, { day: '2026-12-17', seconds: 600, words: 600, fillers: 20, sentences: 80, uniq: 250, react: react[1] }];
let fp = fingerprint(rows([3200, 2000]), [], '2026-12-19'); if (!fp.insights.some((x) => x.includes('1.2 seconds faster'))) fail('response insight ' + fp.insights); ok('Then vs Now includes response time: "1.2 seconds faster"');
fp = fingerprint(rows([0, 0]), [], '2026-12-19'); if (fp.recent.response !== null) fail('null response'); ok('calls without response data show no response metric');
// ---------- API
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const tag = Date.now(), reg = async (n) => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}${tag}@t.com`, password: 'secret1', name: n })).json;
const A = await reg('Quin');
for (const b of [{ type: 'Nope', minutes: 10 }, { type: 'Travel', minutes: 2 }, { type: 'Travel', minutes: 10, date: '2020-01-01' }, { type: 'Travel', minutes: 10, date: 'tomorrow' }]) if ((await call('/goal', 'POST', b, A.token)).status !== 400) fail('goal validation ' + JSON.stringify(b)); ok('goal: bad type, minutes or date are rejected');
const future = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
if ((await call('/goal', 'POST', { type: 'IELTS speaking', minutes: 10, date: future }, A.token)).status !== 200) fail('goal save');
let pl = (await call('/plan', 'GET', null, A.token)).json; if (pl.goal.type !== 'IELTS speaking' || pl.daysLeft !== 30 || pl.tasks[0].goal !== 10) fail('plan api ' + JSON.stringify(pl)); ok('plan API: IELTS goal, 30 days left');
for (const w of ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf']) await call('/words', 'POST', { word: w, context: `I like ${w} a lot` }, A.token);
pl = (await call('/plan', 'GET', null, A.token)).json; if (!pl.tasks.find((t) => t.id === 'review' && t.goal === 7)) fail('review task'); ok('saved words create a review task automatically');
// Word Quest
let q = (await call('/quest', 'GET', null, A.token)).json; if (q.words.length !== 3 || q.creditedToday !== 0) fail('quest ' + JSON.stringify(q)); ok('Word Quest offers 3 target words');
const xp = async () => (await call('/progress', 'GET', null, A.token)).json.xp;
const x0 = await xp();
await call('/calls', 'POST', { peer: 'x', seconds: 120 }, A.token); const x1 = await xp();
const r1 = (await call('/calls', 'POST', { peer: 'x', seconds: 120, used: ['alpha', 'BRAVO ', 'nonexistent', 'alpha'] }, A.token)).json; const x2 = await xp();
if (r1.questCredited !== 2) fail('credited ' + r1.questCredited); if ((x2 - x1) - (x1 - x0) !== 10) fail('quest xp ' + ((x2 - x1) - (x1 - x0))); ok('2 real words used = +10 XP (unknown words and repeats ignored)');
const r2 = (await call('/calls', 'POST', { peer: 'x', seconds: 120, used: ['alpha', 'bravo'] }, A.token)).json; if (r2.questCredited !== 0) fail('same-day repeat'); ok('the same words earn nothing twice in a day');
q = (await call('/quest', 'GET', null, A.token)).json; if (q.creditedToday !== 2 || q.words.some((w) => ['alpha', 'bravo'].includes(w.word))) fail('quest rotation'); ok('credited words rotate out of the next quest');
const rv = (await call('/review', 'GET', null, A.token)).json; if (rv.due !== 5) fail('due after quest ' + rv.due); ok('words used in conversation leave the review queue (counted as reviewed)');
const r3 = (await call('/calls', 'POST', { peer: 'x', seconds: 10, used: ['charlie'] }, A.token)).json; if (r3.questCredited !== 0) fail('short call'); ok('calls under 30 seconds earn no quest credit');
const r4 = (await call('/calls', 'POST', { peer: 'x', seconds: 200, used: ['charlie', 'delta', 'echo', 'foxtrot', 'golf'] }, A.token)).json; if (r4.questCredited !== 3) fail('daily cap ' + r4.questCredited); ok('daily cap: 5 quest words a day (2 + 3)');
// response time through the API
const B = await reg('Resp'); for (const r of [2500, 3500]) await call('/calls', 'POST', { peer: 'x', seconds: 60, metrics: { words: 100, sentences: 10, uniq: 50, react: r } }, B.token);
const fpB = (await call('/fingerprint', 'GET', null, B.token)).json; if (fpB.recent.response !== 3) fail('response ' + fpB.recent.response); ok('fingerprint API averages response time (2.5s and 3.5s = 3.0s)');
pl = (await call('/plan', 'GET', null, B.token)).json; if (pl.focus.id !== 'fillers' && pl.focus.id !== 'sentences' && pl.focus.id !== 'words' && pl.focus.id !== 'accuracy' && pl.focus.id !== 'speed' && pl.focus.id !== 'stretch') fail('focus'); ok('plan focus comes from the learner’s own numbers: ' + pl.focus.title);
await call('/goal', 'DELETE', null, A.token); if ((await call('/goal', 'GET', null, A.token)).json.goal !== null) fail('goal delete'); ok('goal can be removed');
console.log('ALL QUEST TESTS PASSED'); process.exit(0);
