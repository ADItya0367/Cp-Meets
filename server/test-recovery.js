import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { io } from 'socket.io-client';
const OUT = `/tmp/cpt-outbox-${Date.now()}.jsonl`; writeFileSync(OUT, '');
const procs = [];
const cleanup = () => { procs.forEach((p) => p.kill()); try { unlinkSync(OUT); } catch {} };
const fail = (m) => { console.error('FAIL:', m); cleanup(); process.exit(1); };
const ok = (m) => console.log('ok -', m);
setTimeout(() => fail('timeout'), 60000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const start = (port, env) => { const p = spawn('node', ['--disable-warning=ExperimentalWarning', 'index.js'], { env: { ...process.env, PORT: port, DB_FILE: ':memory:', ...env }, stdio: 'ignore' }); procs.push(p); return p; };
const up = async (port) => { for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${port}/`); return true; } catch { await sleep(150); } } return false; };
// ---------- startup safety
const bad = start(3121, { NODE_ENV: 'production' }); const code1 = await new Promise((r) => bad.on('exit', r)); if (code1 !== 1) fail('production without secret should refuse to start'); ok('production mode refuses to start without a JWT_SECRET');
const weak = start(3122, { NODE_ENV: 'production', JWT_SECRET: 'dev-secret-change-me' }); if ((await new Promise((r) => weak.on('exit', r))) !== 1) fail('weak secret'); ok('...and refuses the well-known default secret');
start(3123, { NODE_ENV: 'production', JWT_SECRET: 'a-long-random-secret-for-this-test-123' }); if (!(await up(3123))) fail('prod start'); ok('production starts with a strong secret');
// ---------- main server
start(3120, { MAIL_OUTBOX: OUT, LOGIN_LOCK_MS: '2000', CONTACT_EMAIL: 'help@example.com' }); if (!(await up(3120))) fail('server');
const call = async (path, method = 'GET', body, token) => { const r = await fetch(`http://localhost:3120${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const mails = () => readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const codeFor = (to, nth = -1) => { const m = mails().filter((x) => x.to === to).at(nth); return m && m.text.match(/\b(\d{6})\b/)[1]; };
const reg = async (n, level = 'Intermediate') => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}@t.com`, password: 'secret1', name: n, level })).json;
if ((await call('/config')).json.contactEmail !== 'help@example.com') fail('config'); ok('/config tells the app the support email');
const A = await reg('Ada');
// ---------- forgot / reset
await call('/password/forgot', 'POST', { email: 'ghost@nowhere.com' }); if (mails().length) fail('mail to stranger'); ok('asking to reset an unknown email sends nothing (and looks identical to the user)');
const f1 = await call('/password/forgot', 'POST', { email: 'ada@t.com' }); if (f1.status !== 200 || f1.json.ok !== true) fail('forgot'); await sleep(200);
const code = codeFor('ada@t.com'); if (!/^\d{6}$/.test(code)) fail('no code'); ok('a 6-digit code is emailed');
if ((await call('/password/reset', 'POST', { email: 'ada@t.com', code, password: '123' })).status !== 400) fail('short pw'); ok('too-short new password rejected');
for (let i = 0; i < 5; i++) if ((await call('/password/reset', 'POST', { email: 'ada@t.com', code: '000000', password: 'newsecret1' })).status !== 400) fail('wrong code accepted');
if ((await call('/password/reset', 'POST', { email: 'ada@t.com', code, password: 'newsecret1' })).status !== 400) fail('attempt cap'); ok('after 5 wrong guesses even the right code is refused (cannot be brute-forced)');
await call('/password/forgot', 'POST', { email: 'ada@t.com' }); await sleep(200); const code2 = codeFor('ada@t.com'); if (code2 === code && mails().length < 2) fail('second code');
const rs = await call('/password/reset', 'POST', { email: 'ada@t.com', code: code2, password: 'newsecret1' }); if (rs.status !== 200 || !rs.json.token) fail('reset ' + JSON.stringify(rs)); ok('a fresh code resets the password and signs you in');
if ((await call('/me', 'GET', null, A.token)).status !== 401) fail('old token'); ok('the old login on other devices is signed out');
if ((await call('/me', 'GET', null, rs.json.token)).status !== 200 || (await call('/login', 'POST', { email: 'ada@t.com', password: 'newsecret1' })).status !== 200 || (await call('/login', 'POST', { email: 'ada@t.com', password: 'secret1' })).status !== 401) fail('new pw'); ok('new password works, old password does not');
if ((await call('/password/reset', 'POST', { email: 'ada@t.com', code: code2, password: 'another1' })).status !== 400) fail('code reuse'); ok('a code can only be used once');
const B = await reg('Bea'); for (let i = 0; i < 5; i++) await call('/password/forgot', 'POST', { email: 'bea@t.com' }); await sleep(300);
if (mails().filter((m) => m.to === 'bea@t.com').length !== 3) fail('send cap ' + mails().filter((m) => m.to === 'bea@t.com').length); ok('at most 3 reset emails per hour per account (5 requests, 3 emails)');
// ---------- change password
let tok = rs.json.token;
if ((await call('/password/change', 'POST', { current: 'wrong', password: 'zzzzzz1' }, tok)).status !== 400) fail('wrong current'); ok('changing password needs the current password (and a wrong one does not log you out)');
if ((await call('/me', 'GET', null, tok)).status !== 200) fail('logged out by mistake');
const ch = await call('/password/change', 'POST', { current: 'newsecret1', password: 'thirdpass1' }, tok); if (ch.status !== 200 || (await call('/me', 'GET', null, tok)).status !== 401 || (await call('/me', 'GET', null, ch.json.token)).status !== 200) fail('change'); ok('password changed: you get a new login, old ones are signed out');
// ---------- profile edit
tok = ch.json.token;
for (const b of [{ name: '' }, { name: 'fuck' }, { level: 'Wizard' }]) if ((await call('/me', 'PATCH', b, tok)).status !== 400) fail('patch validation ' + JSON.stringify(b)); ok('profile edit rejects empty/profane names and unknown levels');
const pu = (await call('/me', 'PATCH', { name: '  Ada L  ', level: 'Advanced', goals: ['Exams', 'Hacking'] }, tok)).json.user; if (pu.name !== 'Ada L' || pu.level !== 'Advanced' || pu.goals.join() !== 'Exams') fail('patch ' + JSON.stringify(pu)); ok('name trimmed, level saved, unknown goals dropped');
const C = await reg('Cy', 'Advanced'); const conn = async (t) => { const s = io('http://localhost:3120', { auth: { token: t } }); await new Promise((r) => s.on('connect', r)); return s; };
const sa = await conn(tok), sc = await conn(C.token); const got = new Promise((r) => sc.on('matched', r)); sa.emit('find', { mood: 'Chill' }); await sleep(200); sc.emit('find', { mood: 'Chill' }); const m = await got;
if (m.peer.name !== 'Ada L' || m.peer.level !== 'Advanced') fail('live profile ' + JSON.stringify(m.peer)); ok('a live connection picks up the new name and level for matching immediately');
sa.close(); sc.close();
// ---------- brute force
for (let i = 0; i < 8; i++) await call('/login', 'POST', { email: 'cy@t.com', password: 'wrong!!' });
const lk = await call('/login', 'POST', { email: 'cy@t.com', password: 'secret1' }); if (lk.status !== 429) fail('lockout ' + lk.status); ok('8 wrong passwords lock the account for a while, even for the right password: "' + lk.json.error + '"');
await sleep(2300); if ((await call('/login', 'POST', { email: 'cy@t.com', password: 'secret1' })).status !== 200) fail('unlock'); ok('the lock expires on its own');
cleanup(); console.log('ALL RECOVERY TESTS PASSED'); process.exit(0);
