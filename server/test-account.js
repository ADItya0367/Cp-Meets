import { io } from 'socket.io-client';
import { createHmac } from 'node:crypto';
const U = 'http://localhost:3000';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 15000);
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); const ct = r.headers.get('content-type') || ''; return { status: r.status, json: ct.includes('json') ? await r.json() : null, text: ct.includes('html') ? await r.text() : null }; };
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no ' + ev)), ms); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = Date.now(), base = { password: 'secret1', level: 'Intermediate' };
// age gate + terms
for (const extra of [{}, { adult: true }, { terms: true }, { adult: false, terms: true }]) if ((await call('/signup', 'POST', { ...base, name: 'Kid', email: `k${tag}@t.com`, ...extra })).status !== 400) fail('gate ' + JSON.stringify(extra));
ok('signup refused without 18+ confirmation and terms');
// legal pages are public
for (const [p, w] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Use'], ['/delete-account', 'Delete your account']]) { const r = await call(p); if (r.status !== 200 || !r.text.includes(w)) fail(p); }
ok('privacy, terms and delete-account pages are public');
// TURN credentials: only when configured, HMAC-SHA1 like coturn expects
const A = (await call('/signup', 'POST', { ...base, adult: true, terms: true, name: 'Ana', email: `a${tag}@t.com` })).json, B = (await call('/signup', 'POST', { ...base, adult: true, terms: true, name: 'Ben', email: `b${tag}@t.com` })).json;
const ice = (await call('/ice', 'GET', null, A.token)).json.iceServers;
if (process.env.TURN_SECRET) { const t = ice.find((x) => x.username); const want = createHmac('sha1', process.env.TURN_SECRET).update(t.username).digest('base64'); if (!t || t.credential !== want || !t.username.endsWith(':' + A.user.id)) fail('turn creds'); ok('TURN credentials are short-lived and signed'); }
else { if (ice.length !== 1 || ice[0].username) fail('stun only'); ok('without TURN configured, only STUN is returned'); }
if ((await call('/ice')).status !== 401) fail('ice auth'); ok('/ice requires login');
// build up data, then delete
await call('/calls', 'POST', { peer: 'x', seconds: 120, score: 80 }, A.token); await call('/words', 'POST', { word: 'hello', context: 'c' }, A.token);
await call('/friends/request', 'POST', { userId: B.user.id }, A.token); await call('/friends/accept', 'POST', { userId: A.user.id }, B.token);
await call('/block', 'POST', { userId: A.user.id }, B.token);
const sock = io(U, { auth: { token: A.token } }); await once(sock, 'connect');
if ((await call('/account/delete', 'POST', { password: 'wrong!!' }, A.token)).status !== 401) fail('wrong pw'); ok('deleting needs the right password');
const gone = once(sock, 'disconnect'); const d = await call('/account/delete', 'POST', { password: 'secret1' }, A.token); if (d.status !== 200) fail('delete ' + d.status);
await gone; ok('account deleted and live connection closed');
if ((await call('/me', 'GET', null, A.token)).status !== 401) fail('token still valid'); ok('old login token no longer works');
if ((await call('/login', 'POST', { email: `a${tag}@t.com`, password: 'secret1' })).status !== 401) fail('login after delete'); ok('cannot log in after deletion');
const fb = (await call('/friends', 'GET', null, B.token)).json; if (fb.friends.length || fb.requests.length) fail('friend leftovers'); ok('friend lists are cleaned up');
if ((await call('/blocks', 'GET', null, B.token)).json.blocks.length) fail('block leftovers'); ok('blocks are cleaned up');
const lb = (await call('/leaderboard', 'GET', null, B.token)).json; if (lb.entries.some((e) => e.id === A.user.id)) fail('lb'); ok('deleted user vanishes from the leaderboard');
// the same email can register again
if ((await call('/signup', 'POST', { ...base, adult: true, terms: true, name: 'Ana2', email: `a${tag}@t.com` })).status !== 200) fail('re-signup'); ok('email can be reused after deletion');
console.log('ALL ACCOUNT TESTS PASSED'); process.exit(0);
