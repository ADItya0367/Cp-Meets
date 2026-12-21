const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const slice = (a, b) => script.slice(script.indexOf(a), script.indexOf(b));

test('web client script has valid syntax', () => { new Function(script); });

test('every element id the script looks up exists in the page, and ids are unique', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
  assert.deepEqual(dupes, [], 'duplicate ids');
  const used = new Set([...script.matchAll(/'#([A-Za-z][\w-]*)'/g)].map(m => m[1]).filter(x => !/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(x))); // skip colour codes
  const dynamic = new Set(['t0']); // ids created at runtime
  const missing = [...used].filter(x => !ids.includes(x) && !dynamic.has(x));
  assert.deepEqual(missing, [], 'script references ids missing from the page');
});

test('every API route the client calls exists on the server', () => {
  const server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
  const calls = new Set([...script.matchAll(/['"`](\/api\/[a-z\-\/]+)['"`]/g)].map(m => m[1]));
  for (const c of calls) assert.ok(server.includes(`'${c}'`), 'server has no route ' + c);
});

test('service worker caches files that exist', () => {
  const sw = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
  const shell = [...sw.match(/SHELL = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== '/' && !f.startsWith('/vendor'));
  for (const f of shell) assert.ok(fs.existsSync(path.join(__dirname, '../public', f)), f);
});

test('late-join sender is the longest-present participant', () => {
  const mk = (id, t) => ({ identity: id, joinedAt: new Date(t) });
  const run = room => new Function('room', slice('function isSyncer', 'function pulseTick') + 'return isSyncer("n")')(room);
  assert.equal(run({ localParticipant: mk('me', 1000), remoteParticipants: new Map([['a', mk('a', 500)], ['n', mk('n', 9000)]]) }), false);
  assert.equal(run({ localParticipant: mk('me', 100), remoteParticipants: new Map([['a', mk('a', 500)], ['n', mk('n', 9000)]]) }), true);
});

test('talk time, balance and report escaping', () => {
  const body = `let pPrev=[],pT=0,rxCount=0,chatCount=0,handCount=0,cur='c',t0=Date.now()-120000,poll=null,trans=['[1] <b>x</b>'],agenda=[{t:'Intro <b>',m:5},{t:'Design',m:10}],agIdx=-1,agT0=0,agLog=[{i:0,ms:420000}];
    const talk=new Map(),att=new Map([['u3',{name:'<script>x</script>',s:[[1,0]]}]]),qs=new Map();
    ${slice('const tl=[]', '/*--pure-end--*/')}
    let now=1000;const real=Date.now;Date.now=()=>now;
    pulseTick([{identity:'u1',name:'Riya'}]);now+=30000;pulseTick([{identity:'u2',name:'Arjun'}]);now+=10000;pulseTick([]);Date.now=real;
    const pd=pulseData();const html=reportHtml(snapReport(),'sum <i>');
    return {talk:[talk.get('u1').ms,talk.get('u2').ms],rows:pd.rows.map(r=>r.name),dom:balance([{ms:70},{ms:20},{ms:10}],100),even:balance([{ms:40},{ms:35},{ms:25}],70000),early:balance([{ms:1}],1),html};`;
  const r = new Function(body)();
  assert.deepEqual(r.talk, [30000, 10000]); assert.equal(r.rows[2], '<script>x</script>');
  assert.equal(r.early, 'too early to tell');
  assert.ok(!r.html.includes('<script>') && !r.html.includes('<i>') && !r.html.includes('<b>x</b>'), 'report must escape user text');
  assert.ok(r.html.includes('&lt;script&gt;'));
});

test('recording layout keeps every tile on screen without overlap', () => {
  const gridRects = new Function(slice('function gridRects', 'function drawCover') + 'return gridRects')();
  for (let n = 1; n <= 12; n++) {
    const r = gridRects(n, 1280, 720, 6);
    assert.equal(r.length, n);
    r.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1280 && a.y + a.h <= 720, `n=${n} tile ${i} off screen`);
      r.slice(i + 1).forEach(b => assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `n=${n} overlap`)); });
  }
});

test('calendar invite escapes special characters', () => {
  const icsText = new Function(slice('function icsText', "$('#scs1')") + 'return icsText')();
  const out = icsText({ code: 'abc-defg-hij', title: 'Class; part 1, intro', start: new Date('2026-12-21T10:00:00Z'), end: new Date('2026-12-21T11:00:00Z'), link: 'https://x.test/abc-defg-hij' });
  assert.match(out, /SUMMARY:Class\\; part 1\\, intro/); assert.match(out, /DTSTART:20261221T100000Z/); assert.match(out, /\r\n/);
});

test('activity timeline, busiest minute and transcript search', () => {
  const body = `let t0=0,pT=0,pPrev=[],rxCount=0,chatCount=0,handCount=0,cur='c',poll=null,trans=[],agenda=[],agIdx=-1,agT0=0,agLog=[];const talk=new Map(),att=new Map(),qs=new Map();
    ${slice('const tl=[]', '/*--pure-end--*/')}
    const a=[{t:1000,rx:0,c:0,h:0,q:0},null,{t:60000,rx:3,c:4,h:1,q:2}];
    const svg=timelineSvg(a,3*60000,0);
    return {peak:peakMinute(a),none:peakMinute([null,null]),rects:(svg.match(/<rect/g)||[]).length,svgOk:svg.startsWith('<svg')&&svg.includes('3 min'),
      hits:localAnswer('What did Riya say about the deadline?',['[1] Riya: the deadline is Friday','[2] Arjun: lunch plans','[3] Meera: deadline moved?']),
      empty:localAnswer('what is the',['[1] a: b'])};`;
  const r = new Function(body)();
  assert.equal(r.peak, 2); assert.equal(r.none, -1); assert.equal(r.rects, 6); assert.ok(r.svgOk);
  assert.equal(r.hits.length, 2); assert.match(r.hits[0], /deadline/); assert.deepEqual(r.empty, []);
});

test('timeline stays bounded even with a bad start time', () => {
  const svg = new Function(`const tl=[];${slice('function timelineSvg', 'const STOP')}return timelineSvg([],Date.now(),0)`)();
  assert.ok((svg.match(/<rect/g) || []).length <= 2880, 'at most 1440 minutes of bars');
});

test('private-meeting keys and smart invite links', () => {
  const r = new Function(`${slice('const b64url', 'function agStatus')}
    const k=newKey(),k2=newKey();
    const frag=buildFrag({k,t:1893456000000,n:'Q&A: design review',d:45});
    const back=parseFrag(frag);
    return {len:k.length,ok:/^[A-Za-z0-9_-]{43}$/.test(k),distinct:k!==k2,frag,back,
      badKey:parseFrag('#k=short&t=5').k,badT:parseFrag('#t=123').t,badD:parseFrag('#d=1').d,empty:buildFrag({}),
      soon:relTime(2*3600e3+5*60e3),past:relTime(-30*60e3),now:relTime(1000),days:relTime(3*86400e3)};`)();
  assert.equal(r.len, 43); assert.ok(r.ok); assert.ok(r.distinct);
  assert.ok(r.frag.startsWith('#')); assert.ok(!r.frag.includes('Q&A'), 'title is URL-encoded');
  assert.equal(r.back.k.length, 43); assert.equal(r.back.t, 1893456000000); assert.equal(r.back.n, 'Q&A: design review'); assert.equal(r.back.d, 45);
  assert.equal(r.badKey, undefined); assert.equal(r.badT, undefined); assert.equal(r.badD, undefined); assert.equal(r.empty, '');
  assert.equal(r.soon, 'Starts in 2 h 5 min'); assert.equal(r.past, 'Started 30 min ago'); assert.equal(r.now, 'Starting now'); assert.equal(r.days, 'Starts in 3 days');
});

test('agenda status, planned vs actual and report escaping', () => {
  const body = `let agenda=[],agIdx=-1,agT0=0,agLog=[];const escH=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const fmtMs=ms=>{const s=Math.round(ms/1000);return (s/60|0)+':'+String(s%60).padStart(2,'0')};
    ${slice('function agStatus', 'function coachMsg')}
    const items=[{t:'Intro <b>',m:5},{t:'Design',m:10},{t:'Wrap',m:5}];
    const s1=agStatus(items,0,3*60000),s2=agStatus(items,1,12*60000),none=agStatus(items,9,0);
    const rows=agRows(items,[{i:0,ms:4*60000},{i:1,ms:13*60000}]);
    const html=agHtml({items,log:[{i:0,ms:4*60000},{i:1,ms:13*60000}]});
    return {s1,s2,none,rows,html,d1:fmtDelta(90000),d2:fmtDelta(-60000),d0:fmtDelta(0),empty:agHtml({items:[],log:[]})};`;
  const r = new Function(body)();
  assert.equal(r.s1.left, 2 * 60000); assert.equal(r.s1.over, 0); assert.equal(r.s2.over, 2 * 60000); assert.equal(r.none, null);
  assert.deepEqual(r.rows.map(x => x.delta), [-60000, 180000, null]);
  assert.equal(r.d1, '+1:30'); assert.equal(r.d2, '-1:00'); assert.equal(r.d0, '0:00'); assert.equal(r.empty, '');
  assert.ok(!r.html.includes('<b>') && r.html.includes('Intro &lt;b&gt;') && r.html.includes('not reached') && r.html.includes('+3:00'));
});

test('talk coach only nudges when it matters', () => {
  const c = new Function(`${slice('function coachMsg', 'function pulseTick')}return coachMsg`)();
  assert.equal(c(50, 100, 10, 2), '', 'needs 3+ people');
  assert.equal(c(900000, 1000000, 3, 4), '', 'needs 5+ minutes');
  assert.equal(c(1000, 50000, 10, 4), '', 'needs enough speech to judge');
  assert.match(c(700000, 1000000, 12, 4), /70% of the talking/);
  assert.match(c(0, 400000, 12, 4), /not spoken yet/);
  assert.equal(c(300000, 1000000, 12, 4), '');
});
