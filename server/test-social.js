import { io } from 'socket.io-client';
import { twisterScore } from './challenge.js';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 20000);
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no ' + ev)), ms); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = Date.now();
const su = async (n) => { const e = `${n}${tag}@t.com`; const j = (await call('/signup', 'POST', { adult: true, terms: true, email: e, password: 'secret1', name: n })).json; return { ...j, email: e }; };
const [A, B, C, D] = [await su('Asha'), await su('Bilal'), await su('Chen'), await su('Dara')];
// scoring
if (twisterScore('She sells seashells', 'she sells seashells') !== 100 || twisterScore('a b c d', 'a b') !== 50 || twisterScore('a b', '') !== 0 || twisterScore('a b c d', 'a b c d e f g h') !== 50) fail('scoring'); ok('twister scoring');
// friend requests
await call('/friends/request', 'POST', { email: B.email }, A.token);
await call('/friends/request', 'POST', { email: 'nobody@nowhere.com' }, A.token);
let fb = (await call('/friends', 'GET', null, B.token)).json; if (fb.requests.length !== 1 || fb.requests[0].id !== A.user.id) fail('request list'); ok('friend request arrives');
if ((await call('/friends', 'GET', null, A.token)).json.friends.length) fail('premature friend'); 
await call('/friends/accept', 'POST', { userId: A.user.id }, B.token);
const fa = (await call('/friends', 'GET', null, A.token)).json; fb = (await call('/friends', 'GET', null, B.token)).json;
if (fa.friends[0]?.id !== B.user.id || fb.friends[0]?.id !== A.user.id || fb.requests.length) fail('accept'); ok('accepting makes both friends');
// mutual requests auto-friend; decline works
await call('/friends/request', 'POST', { userId: D.user.id }, C.token); await call('/friends/request', 'POST', { userId: C.user.id }, D.token);
if ((await call('/friends', 'GET', null, C.token)).json.friends[0]?.id !== D.user.id) fail('mutual'); ok('mutual requests become friends');
await call('/friends/request', 'POST', { userId: C.user.id }, A.token); await call('/friends/decline', 'POST', { userId: A.user.id }, C.token);
if ((await call('/friends', 'GET', null, C.token)).json.requests.length) fail('decline'); ok('decline removes request');
// presence + direct invite
const conn = async (u) => { const s = io(U, { auth: { token: u.token } }); await once(s, 'connect'); return s; };
const a = await conn(A), b = await conn(B);
if (!(await call('/friends', 'GET', null, A.token)).json.friends[0].online) fail('presence on'); ok('friend shows online');
const inv = once(b, 'invited'); a.emit('invite', { userId: B.user.id });
const i = await inv; if (i.from.userId !== A.user.id || i.from.name !== 'Asha') fail('invited'); ok('friend receives call invite');
b.emit('invite:accept', { userId: A.user.id });
const [ma, mb] = await Promise.all([once(a, 'matched'), once(b, 'matched')]);
if (!ma.initiator || mb.initiator || ma.peer.userId !== B.user.id || mb.peer.userId !== A.user.id) fail('direct match'); ok('accepting connects both directly');
a.emit('leave'); await once(b, 'peer-left');
const dec = once(a, 'invite:declined'); a.emit('invite', { userId: B.user.id }); await once(b, 'invited'); b.emit('invite:decline', { userId: A.user.id }); await dec; ok('decline notifies caller');
const un = once(a, 'invite:unavailable'); a.emit('invite', { userId: C.user.id }); await un; ok('inviting a non-friend is refused');
b.disconnect(); await wait(300);
if ((await call('/friends', 'GET', null, A.token)).json.friends[0].online) fail('presence off');
const un2 = once(a, 'invite:unavailable'); a.emit('invite', { userId: B.user.id }); await un2; ok('offline friend: unavailable, and shows offline');
// blocked users cannot send requests
await call('/block', 'POST', { userId: A.user.id }, D.token);
await call('/friends/request', 'POST', { userId: D.user.id }, A.token);
if ((await call('/friends', 'GET', null, D.token)).json.requests.length) fail('blocked request'); ok('blocked user cannot send friend request');
// leaderboard
await call('/calls', 'POST', { peer: 'x', seconds: 600, score: 90 }, A.token);
await call('/calls', 'POST', { peer: 'x', seconds: 60, score: 70 }, B.token);
let lb = (await call('/leaderboard', 'GET', null, A.token)).json;
const ia = lb.entries.findIndex((e) => e.id === A.user.id), ib = lb.entries.findIndex((e) => e.id === B.user.id);
if (ia < 0 || ib < 0 || ia > ib || lb.you.xp !== 120) fail('leaderboard ' + JSON.stringify(lb)); ok('weekly leaderboard ranks Asha (120 XP) above Bilal');
lb = (await call('/leaderboard?scope=friends', 'GET', null, A.token)).json;
if (lb.entries.some((e) => ![A.user.id, B.user.id].includes(e.id)) || lb.entries.length !== 2) fail('friends board'); ok('friends board shows only friends + you');
lb = (await call('/leaderboard', 'GET', null, D.token)).json; if (lb.entries.some((e) => e.id === A.user.id)) fail('blocked on board'); ok('blocked users are hidden from each other');
// challenge
const ch = (await call('/challenge', 'GET', null, A.token)).json; if (!ch.phrase || ch.done) fail('challenge get');
const before = (await call('/progress', 'GET', null, A.token)).json.xp;
let r = (await call('/challenge', 'POST', { transcript: ch.phrase }, A.token)).json; if (r.score !== 100 || r.xp !== 15) fail('perfect ' + JSON.stringify(r));
r = (await call('/challenge', 'POST', { transcript: ch.phrase.split(' ').slice(0, 2).join(' ') }, A.token)).json; if (r.score >= 100 || r.best !== 100) fail('best kept');
const after = (await call('/progress', 'GET', null, A.token)).json.xp; if (after - before !== 15) fail('xp ' + (after - before));
if (!(await call('/challenge', 'GET', null, A.token)).json.done) fail('done flag'); ok('daily twister: 100% = +15 XP once, best score kept');
console.log('ALL SOCIAL TESTS PASSED'); process.exit(0);
