// Starts its OWN server with a real database file, builds data in every feature, deletes the account,
// then inspects the database directly: no row may still point at the deleted user.
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { unlinkSync } from 'node:fs';
const PORT = 3100, U = `http://localhost:${PORT}`, DB = `/tmp/cpt-privacy-${Date.now()}.db`;
const fail = (m) => { console.error('FAIL:', m); srv.kill(); process.exit(1); };
const ok = (m) => console.log('ok -', m);
const srv = spawn('node', ['--disable-warning=ExperimentalWarning', 'index.js'], { env: { ...process.env, PORT, DB_FILE: DB }, stdio: 'ignore' });
setTimeout(() => fail('timeout'), 25000);
for (let i = 0; i < 40; i++) { try { await fetch(U); break; } catch { await new Promise((r) => setTimeout(r, 150)); } }
const call = async (path, method = 'GET', body, token) => { const r = await fetch(U + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json() }; };
const reg = async (n) => (await call('/signup', 'POST', { adult: true, terms: true, email: `${n}@t.com`, password: 'secret1', name: n })).json;
const X = await reg('Xena'), Y = await reg('Yuri');
const id = X.user.id, future = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
// create data in every feature
await call('/words', 'POST', { word: 'resilient', context: 'She is resilient and strong' }, X.token);
await call('/calls', 'POST', { peer: 'Yuri', seconds: 200, score: 80, metrics: { words: 100, fillers: 2, sentences: 10, uniq: 60, share: 55, react: 2000 }, used: ['resilient'], moments: [{ type: 'Grammar', before: 'She don’t go', after: 'She doesn’t go' }] }, X.token);
await call('/words', 'POST', { word: 'steady', context: 'Keep a steady pace' }, X.token);
const rv = (await call('/review', 'GET', null, X.token)).json.cards; await call('/review', 'POST', { id: rv[0].id, grade: 'good' }, X.token);
const fx = (await call('/fixit', 'GET', null, X.token)).json.cards[0]; await call('/fixit', 'POST', { id: fx.id, answer: 'She doesn’t go' }, X.token);
await call('/challenge', 'POST', { transcript: (await call('/challenge', 'GET', null, X.token)).json.phrase }, X.token);
await call('/friends/request', 'POST', { userId: Y.user.id }, X.token); await call('/friends/accept', 'POST', { userId: X.user.id }, Y.token);
await call('/friends/request', 'POST', { userId: X.user.id }, Y.token);
await call('/block', 'POST', { userId: Y.user.id }, X.token); await call('/report', 'POST', { userId: Y.user.id, reason: 'Spam' }, X.token);
await call('/goal', 'POST', { type: 'Travel', minutes: 15, date: future }, X.token);
// sanity: the data really exists before deletion
const db = new DatabaseSync(DB), count = (t, c) => db.prepare(`select count(*) n from ${t} where ${c}=?`).get(id).n;
const tables = db.prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%'").all().map((r) => r.name);
const cols = ['user_id', 'friend_id', 'from_id', 'to_id', 'blocked_id', 'reporter_id', 'id'];
const where = (t) => cols.filter((c) => db.prepare(`pragma table_info(${t})`).all().some((x) => x.name === c) && !(t !== 'users' && c === 'id') && !(t === 'users' && c !== 'id'));
const before = {}; for (const t of tables) for (const c of where(t)) before[`${t}.${c}`] = count(t, c);
const empty = Object.entries(before).filter(([k, n]) => n === 0 && !k.startsWith('friends.friend_id') && !k.startsWith('friend_requests.to_id') && !k.startsWith('blocks.blocked_id')).map(([k]) => k);
for (const must of ['calls.user_id', 'words.user_id', 'challenges.user_id', 'review_log.user_id', 'fix_log.user_id', 'mistakes.user_id', 'quest_log.user_id', 'goals.user_id', 'blocks.user_id', 'reports.reporter_id', 'friends.user_id']) if (!before[must]) fail('test setup did not create data in ' + must);
ok('test data created in ' + Object.keys(before).length + ' places across ' + tables.length + ' tables');
// delete, then inspect the database file itself
const d = await call('/account/delete', 'POST', { password: 'secret1' }, X.token); if (d.status !== 200) fail('delete ' + d.status);
const leftovers = []; for (const t of tables) for (const c of where(t)) { if (t === 'reports' && c === 'reported_id') continue; const n = count(t, c); if (n) leftovers.push(`${t}.${c}=${n}`); }
if (leftovers.length) fail('DATA LEFT BEHIND after deletion: ' + leftovers.join(', '));
ok('after deleting the account, no row in any table still belongs to the user');
const rep = db.prepare('select count(*) n from reports where reporter_id=?').get(id).n; if (rep) fail('filed reports remain'); ok('reports the user filed are removed');
const yb = (await call('/blocks', 'GET', null, Y.token)).json.blocks; if (yb.length) fail('other user list'); 
db.close(); srv.kill(); try { unlinkSync(DB); } catch {} console.log('ALL PRIVACY TESTS PASSED'); process.exit(0);
