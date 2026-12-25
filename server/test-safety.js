import { io } from 'socket.io-client';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 15000);
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no ' + ev)), ms); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
const quiet = (s, ev, ms = 700) => new Promise((res) => { let got = false; s.once(ev, () => (got = true)); setTimeout(() => res(!got), ms); });
const tag = Date.now();
const su = async (n) => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}${tag}@t.com`, password: 'secret1', name: n })).json;
if ((await call('/signup', 'POST', { adult: true, terms: true, email: `bad${tag}@t.com`, password: 'secret1', name: 'fuck' })).status !== 400) fail('profane name'); ok('profane name rejected');
const [A, B, C] = [await su('Asha'), await su('Bilal'), await su('Chen')];
const conn = async (u) => { const s = io(U, { auth: { token: u.token } }); await once(s, 'connect'); return s; };
const [a, b, c] = [await conn(A), await conn(B), await conn(C)];

// profanity filter on captions
a.emit('find', { mood: 'Chill' }); await new Promise((r) => setTimeout(r, 150)); b.emit('find', { mood: 'Chill' });
const [ma, mb] = await Promise.all([once(a, 'matched'), once(b, 'matched')]);
if (!ma.peer.userId || ma.peer.userId !== B.user.id) fail('peer userId'); ok('match includes peer id for reporting');
const cap = once(b, 'caption'); a.emit('caption', { to: ma.peerId, text: 'what the fuck is this', final: true });
const cc = await cap; if (cc.text !== 'what the f*** is this') fail('mask ' + cc.text); ok('caption profanity masked: ' + cc.text);
a.emit('leave'); await once(b, 'peer-left');

// reports + blocks
if ((await call('/report', 'POST', { userId: B.user.id, reason: 'Nope' }, A.token)).status !== 400) fail('bad reason'); ok('invalid reason rejected');
if ((await call('/report', 'POST', { userId: A.user.id, reason: 'Spam' }, A.token)).status !== 400) fail('self report'); ok('cannot report yourself');
if ((await call('/report', 'POST', { userId: B.user.id, reason: 'Harassment', context: 'rude', block: true }, A.token)).status !== 200) fail('report'); ok('report + block saved');
const bl = (await call('/blocks', 'GET', null, A.token)).json.blocks; if (bl.length !== 1 || bl[0].id !== B.user.id) fail('blocks list'); ok('block list shows Bilal');

// blocked users are never matched (either direction)
a.emit('find', { mood: 'Chill' }); b.emit('find', { mood: 'Chill' });
if (!(await quiet(a, 'matched')) || !(await quiet(b, 'matched'))) fail('blocked pair matched'); ok('blocked pair is never matched');
a.emit('leave'); b.emit('leave');
await call('/block/' + B.user.id, 'DELETE', null, A.token);
a.emit('find', { mood: 'Chill' }); await new Promise((r) => setTimeout(r, 150)); b.emit('find', { mood: 'Chill' });
await Promise.all([once(a, 'matched'), once(b, 'matched')]); ok('unblocking allows matching again');
a.emit('leave'); await once(b, 'peer-left');

// progress: missions, xp, badges
await call('/calls', 'POST', { peer: 'x', seconds: 360, score: 85 }, A.token);
for (const w of ['alpha', 'bravo', 'charlie']) await call('/words', 'POST', { word: w, context: 'c' }, A.token);
const pr = (await call('/progress', 'GET', null, A.token)).json;
if (!pr.missions.every((m) => m.done)) fail('missions ' + JSON.stringify(pr.missions));
if (pr.xp !== 95 || pr.level !== 1 || pr.into !== 95 || pr.span !== 100) fail('xp ' + JSON.stringify(pr));
if (!pr.badges.find((x) => x.id === 'first').earned || pr.badges.find((x) => x.id === 'words25').earned) fail('badges'); ok('missions done, 95 XP, level 1, badges correct');
const pc = (await call('/progress', 'GET', null, C.token)).json; if (pc.xp !== 0 || pc.missions.some((m) => m.done)) fail('fresh user progress'); ok('fresh user starts at 0');
console.log('ALL SAFETY TESTS PASSED'); process.exit(0);
