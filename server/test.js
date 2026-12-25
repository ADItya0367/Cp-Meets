import { io } from 'socket.io-client';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 8000);
const call = async (path, method = 'GET', body, token) => {
  const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json() };
};
const tag = Date.now();
const A = await call('/signup', 'POST', { adult: true, terms: true, email: `a${tag}@t.com`, password: 'secret1', name: 'Anjali', level: 'Intermediate', goals: ['Exams'] });
const B = await call('/signup', 'POST', { adult: true, terms: true, email: `b${tag}@t.com`, password: 'secret1', name: 'Rohan', level: 'Intermediate' });
if (A.status !== 200 || B.status !== 200) fail('signup'); ok('signup x2');
if ((await call('/signup', 'POST', { adult: true, terms: true, email: `a${tag}@t.com`, password: 'secret1', name: 'X' })).status !== 409) fail('duplicate email'); ok('duplicate email rejected');
if ((await call('/login', 'POST', { email: `a${tag}@t.com`, password: 'wrong!!' })).status !== 401) fail('bad login'); ok('wrong password rejected');
const L = await call('/login', 'POST', { email: `a${tag}@t.com`, password: 'secret1' }); if (!L.json.token) fail('login'); ok('login');
if ((await call('/me')).status !== 401) fail('me without token'); ok('/me needs token');
await call('/words', 'POST', { word: 'Passionate', context: 'I am passionate about it' }, A.json.token);
await call('/words', 'POST', { word: 'passionate', context: 'dupe' }, A.json.token);
let w = (await call('/words', 'GET', null, A.json.token)).json.words; if (w.length !== 1 || w[0].word !== 'passionate') fail('words'); ok('vault save + dedupe');
await call('/words/' + w[0].id, 'DELETE', null, A.json.token);
if ((await call('/words', 'GET', null, A.json.token)).json.words.length !== 0) fail('delete'); ok('vault delete');
await call('/calls', 'POST', { peer: 'Rohan', seconds: 120, score: 85 }, A.json.token);
const me = (await call('/me', 'GET', null, A.json.token)).json; if (me.stats.calls !== 1 || me.stats.seconds !== 120 || me.stats.streak !== 1 || me.stats.best !== 85) fail('stats ' + JSON.stringify(me.stats)); ok('call stats + streak');
if (!await new Promise((r) => { const s = io(U, { auth: { token: 'bad' } }); s.on('connect_error', () => r(true)); s.on('connect', () => r(false)); })) fail('socket auth'); ok('socket rejects bad token');
const T = await call('/tutor', 'POST', { messages: [{ role: 'assistant', content: 'Hi' }, { role: 'user', content: 'I go to college yesterday' }] }, A.json.token);
if (T.status !== 200 || !T.json.reply.includes('I went to college yesterday') || T.json.source !== 'basic') fail('tutor fallback ' + JSON.stringify(T)); ok('Cody fallback corrects grammar');
if ((await call('/tutor', 'POST', { messages: [] }, A.json.token)).status !== 400) fail('tutor empty'); ok('Cody rejects empty message');
if ((await call('/tutor', 'POST', { messages: [{ role: 'user', content: 'hi' }] })).status !== 401) fail('tutor auth'); ok('Cody needs login');
const a = io(U, { auth: { token: A.json.token } }), b = io(U, { auth: { token: B.json.token } });
const got = {};
for (const [x, k] of [[a, 'a'], [b, 'b']]) {
  x.on('matched', (m) => { got[k] = m; if (got.a && got.b) go(); });
  x.on('caption', ({ text, final }) => { if (text === 'hello there' && final) { ok('caption relayed'); x.emit('leave'); } });
  x.on('peer-left', () => { ok('peer-left'); console.log('ALL PASSED'); process.exit(0); });
}
function go() { ok('matched ' + got.a.peer.name + ' <-> ' + got.b.peer.name); const s = got.a.initiator ? a : b, o = got.a.initiator ? got.a : got.b; s.emit('caption', { to: o.peerId, text: 'hello there', final: true }); }
a.on('connect', () => a.emit('find', { mood: 'Chill' }));
b.on('connect', () => setTimeout(() => b.emit('find', { mood: 'Chill' }), 200));
