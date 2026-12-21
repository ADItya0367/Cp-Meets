const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

// Loads the whole page script in a simulated browser. Catches load-time mistakes (a misspelled variable,
// a missing element) that unit tests of single functions cannot see.
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const wins = [];
after(() => wins.forEach(w => w.close()));

function boot(url = 'http://localhost/', store = {}, tail = '') {
  const errors = [];
  const dom = new JSDOM(html.replace(/<script>[\s\S]*?<\/script>/, ''), { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  wins.push(w);
  for (const [k, v] of Object.entries(store)) w.localStorage.setItem(k, v);
  w.addEventListener('error', e => errors.push(String(e.message)));
  w.LivekitClient = { RoomEvent: new Proxy({}, { get: (_, k) => String(k) }), Track: { Source: { Camera: 'camera', ScreenShare: 'screen_share' } },
    VideoPresets: { h540: {} }, isBrowserSupported: () => true, isE2EESupported: () => true, DisconnectReason: {} };
  w.fetch = () => Promise.resolve({ ok: true, json: async () => ({ summary: false }) });
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.CSS = { escape: s => s };
  w.HTMLMediaElement.prototype.play = () => Promise.resolve();
  const result = w.eval(script + '\n;' + (tail || '0'));
  return { w, errors, result };
}

test('the page script loads with no errors and wires its buttons', () => {
  const { w, errors } = boot();
  assert.deepEqual(errors, []);
  const d = w.document;
  d.querySelector('#privbtn').click();
  assert.equal(d.querySelector('#privbtn').getAttribute('aria-checked'), 'true');
  d.querySelector('#privbtn').click();
  assert.equal(d.querySelector('#privbtn').getAttribute('aria-checked'), 'false');
});

test('an invite link with a key and a schedule fills the join screen', () => {
  const key = 'A'.repeat(43), t = Date.now() + 3 * 3600e3;
  const { w, errors } = boot(`http://localhost/abc-defg-hij#k=${key}&t=${t}&n=Design%20review&d=45`);
  assert.deepEqual(errors, []);
  const d = w.document;
  assert.equal(d.querySelector('#cd').value, 'abc-defg-hij');
  assert.equal(d.querySelector('#privbtn').disabled, true);
  assert.equal(d.querySelector('#invt').textContent, 'Design review');
  assert.match(d.querySelector('#invr').textContent, /^Starts in 2 h 59 min|^Starts in 3 h/);
  assert.match(d.querySelector('#invw').textContent, /45 min/);
  assert.equal(w.localStorage.getItem('cpm_key_abc-defg-hij'), key, 'key is remembered for reloads');
  assert.equal(w.eval("inviteUrl('abc-defg-hij')").includes('#k=' + key), true);
});

test('invite links ignore malformed keys and times', () => {
  const { w, errors } = boot('http://localhost/abc-defg-hij#k=nope&t=12');
  assert.deepEqual(errors, []);
  assert.equal(w.document.querySelector('#privbtn').disabled, false);
  assert.equal(w.document.querySelector('#inv').style.display, 'none');
});

test('agenda messages are validated and drive the banner state', () => {
  const tail = `room={localParticipant:{identity:'me'},remoteParticipants:new Map()};
    applyAg({items:[{t:'Intro',m:5},{t:'<b>x</b>'.repeat(30),m:9999},{t:5,m:1},null],idx:1,el:60000});
    const a={n:agenda.length,m:agenda[1].m,tlen:agenda[1].t.length,idx:agIdx};
    applyAg({items:[{t:'A',m:1}],idx:7,el:-5});a.badIdx=agIdx;
    applyAg({items:[{t:'A',m:1}],idx:0,el:60000});a.banner=$('#agb').textContent;a.shown=$('#agb').style.display;
    JSON.stringify(a)`;
  const { errors, result } = boot('http://localhost/', {}, tail);
  assert.deepEqual(errors, []);
  const a = JSON.parse(result);
  assert.equal(a.n, 2); assert.equal(a.m, 180); assert.ok(a.tlen <= 60); assert.equal(a.idx, 1);
  assert.equal(a.badIdx, -1, 'out-of-range index is rejected');
  assert.equal(a.shown, 'block'); assert.match(a.banner, /^1\/1 · A · \+0:00 over|^1\/1 · A · 0:00 left|over|left/);
});
