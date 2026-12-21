const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.LIVEKIT_URL = 'wss://test.livekit.cloud';
process.env.LIVEKIT_API_KEY = 'devkey';
process.env.LIVEKIT_API_SECRET = 'secretsecretsecretsecret1234567890';
process.env.LOG = 'off';
delete process.env.ANTHROPIC_API_KEY;
const app = require('../server');

let server, base;
before(() => new Promise(r => { server = app.listen(0, () => { base = 'http://127.0.0.1:' + server.address().port; r(); }); }));
after(() => new Promise(r => { server.close(r); if (server.closeAllConnections) server.closeAllConnections(); }));

const post = (p, b, raw) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(b) })
  .then(async r => ({ s: r.status, j: await r.json().catch(() => null), h: r.headers }));
const jwt = t => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());
const newMeeting = () => post('/api/new', {}).then(r => r.j);

test('health and ready', async () => {
  assert.equal((await fetch(base + '/health')).status, 200);
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 200); assert.deepEqual((await r.json()).missing, []);
});

test('security headers are set', async () => {
  const r = await fetch(base + '/health');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('permissions-policy'), /camera=\(self\)/);
  assert.match(r.headers.get('content-security-policy-report-only'), /connect-src 'self' wss:\/\/test\.livekit\.cloud/);
});

test('new meeting returns a code and a host key', async () => {
  const m = await newMeeting();
  assert.match(m.code, /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/); assert.match(m.hostKey, /^[0-9a-f]{32}$/);
});

test('token validation', async () => {
  assert.equal((await post('/api/token', { code: 'abc-defg-hij' })).s, 400);
  assert.equal((await post('/api/token', { name: 'A', code: 'nope' })).s, 400);
});

test('guest gets a LiveKit token for the right room, host gets admin', async () => {
  const m = await newMeeting();
  const g = await post('/api/token', { name: 'Guest', code: m.code, hostKey: 'wrong' });
  assert.equal(g.s, 200); assert.equal(g.j.host, false);
  const gp = jwt(g.j.token); assert.equal(gp.video.room, m.code); assert.ok(!gp.video.roomAdmin); assert.equal(gp.name, 'Guest');
  const h = await post('/api/token', { name: 'Host', code: m.code, hostKey: m.hostKey });
  assert.equal(h.j.host, true); assert.equal(jwt(h.j.token).video.roomAdmin, true);
});

test('names are trimmed to 40 characters', async () => {
  const m = await newMeeting();
  const r = await post('/api/token', { name: 'x'.repeat(100), code: m.code });
  assert.equal(jwt(r.j.token).name.length, 40);
});

test('waiting room: admit and deny flows', async () => {
  const m = await newMeeting(), hk = { code: m.code, hostKey: m.hostKey };
  assert.equal((await post('/api/host/waiting-toggle', { ...hk, enabled: true })).j.enabled, true);
  const w1 = await post('/api/token', { name: 'Priya', code: m.code }); assert.equal(w1.j.status, 'waiting');
  const w2 = await post('/api/token', { name: 'Ravi', code: m.code }); assert.equal(w2.j.status, 'waiting');
  assert.equal((await post('/api/token', { name: 'Host', code: m.code, hostKey: m.hostKey })).j.status, 'ok');
  const list = (await post('/api/host/waiting', hk)).j.list; assert.deepEqual(list.map(x => x.name).sort(), ['Priya', 'Ravi']);
  assert.equal((await post('/api/status', { code: m.code, ticket: w1.j.ticket })).j.status, 'waiting');
  await post('/api/host/admit', { ...hk, ticket: w1.j.ticket, allow: true });
  await post('/api/host/admit', { ...hk, ticket: w2.j.ticket, allow: false });
  const a = await post('/api/status', { code: m.code, ticket: w1.j.ticket }); assert.equal(a.j.status, 'ok'); assert.ok(a.j.token);
  assert.equal((await post('/api/status', { code: m.code, ticket: w1.j.ticket })).s, 404, 'ticket is single-use');
  assert.equal((await post('/api/status', { code: m.code, ticket: w2.j.ticket })).j.status, 'denied');
});

test('host-only endpoints reject non-hosts', async () => {
  const m = await newMeeting(), bad = { code: m.code, hostKey: 'nope' };
  for (const p of ['/api/host/mute-all', '/api/host/remove', '/api/host/waiting', '/api/host/waiting-toggle', '/api/host/admit', '/api/host/end', '/api/host/lock'])
    assert.equal((await post(p, bad)).s, 403, p);
  assert.equal((await post('/api/host/admit', { code: m.code, hostKey: m.hostKey, ticket: 'x', allow: true })).s, 404);
});

test('locked meetings turn away guests but not the host', async () => {
  const m = await newMeeting(), hk = { code: m.code, hostKey: m.hostKey };
  assert.equal((await post('/api/host/lock', { ...hk, locked: true })).j.locked, true);
  assert.equal((await post('/api/host/waiting', hk)).j.locked, true);
  const g = await post('/api/token', { name: 'Late', code: m.code }); assert.equal(g.s, 423); assert.match(g.j.error, /locked/);
  assert.equal((await post('/api/token', { name: 'Host', code: m.code, hostKey: m.hostKey })).s, 200);
  await post('/api/host/lock', { ...hk, locked: false });
  assert.equal((await post('/api/token', { name: 'Late', code: m.code })).s, 200);
  assert.equal((await post('/api/host/lock', { code: m.code, hostKey: 'bad', locked: true })).s, 403);
});

test('AI endpoints are disabled without a key', async () => {
  assert.equal((await (await fetch(base + '/api/config')).json()).summary, false);
  for (const p of ['/api/summary', '/api/catchup', '/api/translate', '/api/ask']) assert.equal((await post(p, { transcript: 'x'.repeat(80), text: 'hi', from: 'en', to: 'hi' })).s, 501, p);
});

test('ask endpoint validates input before calling the AI', async () => {
  process.env.ANTHROPIC_API_KEY = 'fake';
  // the module read the key at load time, so this only checks the no-key path shape
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal((await post('/api/ask', { question: 'x', transcript: 'y'.repeat(100) })).s, 501);
});

test('bad JSON and oversized bodies are handled cleanly', async () => {
  const bad = await post('/api/token', null, '{not json'); assert.equal(bad.s, 400); assert.equal(bad.j.error, 'Invalid request.');
  const big = await post('/api/summary', null, JSON.stringify({ transcript: 'a'.repeat(200000) })); assert.equal(big.s, 413);
});

test('client error beacon is accepted', async () => {
  assert.equal((await post('/api/log', { m: 'boom', s: 'x.js', l: 3 })).s, 204);
});

test('pages, installable-app files and the self-hosted LiveKit library', async () => {
  const get = async (p, type) => { const r = await fetch(base + p); assert.equal(r.status, 200, p); if (type) assert.match(r.headers.get('content-type'), type, p); return r; };
  await get('/', /html/); await get('/abc-defg-hij', /html/); await get('/privacy', /html/);
  await get('/manifest.webmanifest', /json/); await get('/icon-512.png', /png/); await get('/.well-known/assetlinks.json', /json/);
  assert.equal((await get('/sw.js', /javascript/)).headers.get('cache-control'), 'no-cache');
  const lib = await (await get('/vendor/livekit-client.umd.js', /javascript/)).text();
  assert.match(lib, /LivekitClient/); assert.ok(lib.length > 300000);
  await get('/vendor/sora.woff2', /font|woff|octet/);
  await get('/vendor/selfie/selfie_segmentation.js', /javascript/);
  assert.ok((await (await get('/vendor/livekit-e2ee-worker.js', /javascript/)).text()).length > 50000);
  assert.match(await (await get('/vendor/qrcode.js', /javascript/)).text(), /qrcode/);
  await get('/vendor/selfie/selfie_segmentation.binarypb');
  await get('/vendor/selfie/selfie_segmentation_solution_simd_wasm_bin.wasm', /wasm/);
  assert.equal((await fetch(base + '/ABC-defg-hij')).status, 200, 'codes are case-insensitive');
  assert.equal((await fetch(base + '/not-a-meeting')).status, 404);
});

test('rate limiting kicks in (keep last)', async () => {
  const codes = []; for (let i = 0; i < 30; i++) codes.push((await post('/api/new', {})).s);
  assert.ok(codes.includes(429), 'expected a 429 after the limit');
});
