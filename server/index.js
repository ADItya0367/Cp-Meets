import { createServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { randomBytes, scryptSync, timingSafeEqual, createHmac, createHash, randomInt } from 'node:crypto';
import { sendMail } from './mailer.js';
import { adminHtml } from './admin.js';
import { privacyHtml, termsHtml, deleteHtml } from './legal.js';
import { db } from './db.js';
import { tutorReply, LANGS } from './tutor.js';
import { reviewCall } from './coach.js';
import { clean, hasProfanity } from './profanity.js';
import { phraseFor, twisterScore, norm } from './challenge.js';
import { styleLabel, styleBonus, fingerprint, buildPlan, GOAL_TYPES } from './growth.js';
import { schedule, blank } from './srs.js';
const rate = new Map(), reviewRate = new Map();

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'dev-secret-change-me' || process.env.JWT_SECRET.length < 24)) {
  console.error('Refusing to start: set JWT_SECRET (24+ characters) when NODE_ENV=production.'); process.exit(1);
}
const sign = (u) => jwt.sign({ id: u.id, tv: u.tv || 0 }, SECRET, { expiresIn: '60d' }); // tv = "token version": bumping it signs the user out everywhere
const hashPw = (pw) => { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(pw, salt, 32).toString('hex'); };
const checkPw = (pw, stored) => { const [salt, h] = stored.split(':'); const a = Buffer.from(h, 'hex'), b = scryptSync(pw, salt, 32); return a.length === b.length && timingSafeEqual(a, b); };
const getUser = (id) => db.prepare('select * from users where id=?').get(id);
const faceOf = (u) => u.face || u.name; // the seed that draws someone's illustrated face
const pub = (u) => ({ id: u.id, name: u.name, email: u.email, level: u.level, goals: JSON.parse(u.goals || '[]'), face: faceOf(u), lang: u.lang || 'English' });
const verify = (t) => { try { const p = jwt.verify(t, SECRET), u = getUser(p.id); return u && !u.banned && (u.tv || 0) === (p.tv || 0) ? u : null; } catch { return null; } };
const blocked = (a, b) => !!db.prepare('select 1 from blocks where (user_id=? and blocked_id=?) or (user_id=? and blocked_id=?)').get(a, b, b, a);
const isFriend = (a, b) => !!db.prepare('select 1 from friends where user_id=? and friend_id=?').get(a, b);
const makeFriends = (a, b) => { const q = db.prepare('insert or ignore into friends(user_id,friend_id) values(?,?)'); q.run(a, b); q.run(b, a); db.prepare('delete from friend_requests where (from_id=? and to_id=?) or (from_id=? and to_id=?)').run(a, b, b, a); };
const onlineUsers = new Map(); // userId -> Set(socketId)
const invites = new Map();     // `${fromUser}:${toUser}` -> { fromSock, toSock, exp }
const REASONS = ['Harassment', 'Inappropriate language', 'Spam', 'Underage', 'Other'];
const day = (d = new Date()) => d.toISOString().slice(0, 10);

const readBody = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 1e5) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch { ok({}); } }); });
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS' }); res.end(JSON.stringify(obj)); };

function progress(id) {
  const s = stats(id), today = day();
  const t = db.prepare('select coalesce(sum(seconds),0) sec, max(score) best from calls where user_id=? and day=?').get(id, today);
  const wordsToday = db.prepare('select count(*) c from words where user_id=? and created>=?').get(id, Date.parse(today + 'T00:00:00Z')).c;
  const cx = db.prepare('select coalesce(sum(xp),0) x from challenges where user_id=?').get(id).x;
  const rv = db.prepare('select coalesce(sum(n),0) n from review_log where user_id=?').get(id).n;
  const due = db.prepare('select count(*) c from words where user_id=? and due<=?').get(id, Date.now()).c;
  const fx = db.prepare('select coalesce(sum(n),0) n from fix_log where user_id=?').get(id).n;
  const qx = db.prepare('select count(*) c from quest_log where user_id=?').get(id).c;
  const xp = Math.round((s.seconds / 60) * 10) + s.words * 5 + s.calls * 20 + cx + rv * 2 + fx * 3 + qx * 5;
  const level = Math.floor(Math.sqrt(xp / 100)) + 1, base = (level - 1) ** 2 * 100, next = level ** 2 * 100;
  const missions = [
    { id: 'talk', title: 'Talk for 5 minutes', goal: 5, progress: Math.min(5, Math.floor(t.sec / 60)) },
    { id: 'words', title: 'Save 3 new words', goal: 3, progress: Math.min(3, wordsToday) },
    { id: 'clear', title: 'Score 80+ in a call', goal: 1, progress: (t.best ?? 0) >= 80 ? 1 : 0 },
  ].map((m) => ({ ...m, done: m.progress >= m.goal }));
  const badges = [
    { id: 'first', name: 'First call', earned: s.calls >= 1 }, { id: 'streak7', name: '7-day streak', earned: s.streak >= 7 },
    { id: 'words25', name: 'Word collector', earned: s.words >= 25 }, { id: 'clear90', name: 'Clear speaker', earned: (s.best ?? 0) >= 90 },
  ];
  return { xp, level, into: xp - base, span: next - base, missions, badges, due, fixes: dueMistakes(id) };
}

const styleAvg = (id) => { const r = db.prepare('select avg(share) a, count(share) c from (select share from calls where user_id=? and share is not null order by id desc limit 10)').get(id); return r.c >= 2 ? Math.round(r.a) : null; };
const dueMistakes = (id) => db.prepare('select count(*) c from mistakes where user_id=? and due<=?').get(id, Date.now()).c;

// This week's XP for one person (same formula as the leaderboard; test-activity.js checks the two agree).
function weekXp(id) {
  const since = day(new Date(Date.now() - 6 * 864e5)), ms = Date.parse(since + 'T00:00:00Z');
  const r = db.prepare(`select
    coalesce((select sum(seconds) from calls where user_id=? and day>=?),0) sec, coalesce((select count(*) from calls where user_id=? and day>=?),0) calls,
    coalesce((select count(*) from words where user_id=? and created>=?),0) words, coalesce((select sum(xp) from challenges where user_id=? and day>=?),0) ch,
    coalesce((select sum(n) from review_log where user_id=? and day>=?),0) rv, coalesce((select sum(n) from fix_log where user_id=? and day>=?),0) fx,
    coalesce((select count(*) from quest_log where user_id=? and day>=?),0) qx`).get(id, since, id, since, id, ms, id, since, id, since, id, since, id, since);
  return Math.round((r.sec / 60) * 10) + r.calls * 20 + r.words * 5 + r.ch + r.rv * 2 + r.fx * 3 + r.qx * 5;
}

function leaderboard(me, scope) {
  const since = day(new Date(Date.now() - 6 * 864e5)), sinceMs = Date.parse(since + 'T00:00:00Z');
  const rows = db.prepare(`select u.id, u.name, u.face,
    coalesce((select sum(seconds) from calls c where c.user_id=u.id and c.day>=?),0) sec,
    coalesce((select count(*) from calls c where c.user_id=u.id and c.day>=?),0) calls,
    coalesce((select count(*) from words w where w.user_id=u.id and w.created>=?),0) words,
    coalesce((select sum(xp) from challenges h where h.user_id=u.id and h.day>=?),0) ch,
    coalesce((select sum(n) from review_log r where r.user_id=u.id and r.day>=?),0) rv,
    coalesce((select sum(n) from fix_log f where f.user_id=u.id and f.day>=?),0) fx,
    coalesce((select count(*) from quest_log q where q.user_id=u.id and q.day>=?),0) qx from users u`).all(since, since, sinceMs, since, since, since, since)
    .map((r) => ({ id: r.id, name: r.name, face: r.face || r.name, xp: Math.round((r.sec / 60) * 10) + r.calls * 20 + r.words * 5 + r.ch + r.rv * 2 + r.fx * 3 + r.qx * 5 }))
    .filter((r) => r.id === me || !blocked(me, r.id));
  const pool = scope === 'friends' ? rows.filter((r) => r.id === me || isFriend(me, r.id)) : rows.filter((r) => r.xp > 0 || r.id === me);
  pool.sort((a, b) => b.xp - a.xp || a.id - b.id);
  const ranked = pool.map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, face: r.face, xp: r.xp, me: r.id === me }));
  return { entries: ranked.slice(0, 20), you: ranked.find((r) => r.me) };
}

const LOCK_MS = +process.env.LOGIN_LOCK_MS || 15 * 60000, MAX_FAILS = 8, fails = new Map(), resetSends = new Map();
const lockLeft = (k) => { const f = fails.get(k); if (!f) return 0; if (Date.now() - f.first > LOCK_MS) { fails.delete(k); return 0; } return f.n >= MAX_FAILS ? LOCK_MS - (Date.now() - f.first) : 0; };
const failLogin = (k) => { if (fails.size > 10000) fails.clear(); const f = fails.get(k); if (!f || Date.now() - f.first > LOCK_MS) fails.set(k, { n: 1, first: Date.now() }); else f.n++; };
const hashCode = (c) => createHash('sha256').update('cpt-reset:' + c).digest('hex');
const adminOk = (req) => { const t = process.env.ADMIN_TOKEN; if (!t) return false; const h = (x) => createHash('sha256').update(String(x)).digest(); return timingSafeEqual(h(req.headers['x-admin-token'] || ''), h(t)); };
const kick = (id) => { for (const sid of [...(onlineUsers.get(id) || [])]) io.sockets.sockets.get(sid)?.disconnect(true); };

function deleteUser(id) {
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  db.exec('begin');
  try {
    run('delete from calls where user_id=?', id); run('delete from words where user_id=?', id); run('delete from challenges where user_id=?', id);
    run('delete from friends where user_id=? or friend_id=?', id, id); run('delete from friend_requests where from_id=? or to_id=?', id, id);
    run('delete from blocks where user_id=? or blocked_id=?', id, id);
    for (const t of ['review_log', 'fix_log', 'mistakes', 'quest_log', 'goals', 'resets']) run(`delete from ${t} where user_id=?`, id); run('delete from reports where reporter_id=?', id); run('delete from users where id=?', id);
    db.exec('commit');
  } catch (e) { db.exec('rollback'); throw e; }
  for (const sid of [...(onlineUsers.get(id) || [])]) io.sockets.sockets.get(sid)?.disconnect(true);
}

function fpFor(id) {
  const rows = db.prepare('select day, seconds, coalesce(words,0) words, coalesce(fillers,0) fillers, coalesce(sentences,0) sentences, coalesce(uniq,0) uniq, coalesce(react,0) react from calls where user_id=?').all(id);
  const md = db.prepare("select strftime('%Y-%m-%d', created/1000, 'unixepoch') d from mistakes where user_id=?").all(id).map((r) => r.d);
  return fingerprint(rows, md, day());
}

function stats(id) {
  const t = db.prepare('select count(*) c, coalesce(sum(seconds),0) s from calls where user_id=?').get(id);
  const days = db.prepare('select distinct day from calls where user_id=?').all(id).map((r) => r.day);
  const d = new Date(); if (!days.includes(day(d))) d.setDate(d.getDate() - 1);
  let streak = 0; while (days.includes(day(d))) { streak++; d.setDate(d.getDate() - 1); }
  const words = db.prepare('select count(*) c from words where user_id=?').get(id).c;
  const best = db.prepare('select max(score) b from calls where user_id=?').get(id).b;
  const avg = styleAvg(id);
  return { calls: t.c, seconds: t.s, streak, words, best, style: { avg, label: styleLabel(avg) } };
}

const http = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const p = new URL(req.url, 'http://x').pathname, m = req.method;
  try {
    if (p === '/' && m === 'GET') return send(res, 200, { ok: true });
    const legal = { '/privacy': privacyHtml, '/terms': termsHtml, '/delete-account': deleteHtml }[p];
    if (legal && m === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(legal()); }
    if (p === '/signup' && m === 'POST') {
      const b = await readBody(req), email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 30);
      if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Enter a valid email address' });
      if (String(b.password || '').length < 6) return send(res, 400, { error: 'Password needs at least 6 characters' });
      if (b.adult !== true || b.terms !== true) return send(res, 400, { error: 'You must be 18 or older and accept the terms to use Cp Talks' });
      if (!name) return send(res, 400, { error: 'Enter your name' });
      if (hasProfanity(name)) return send(res, 400, { error: 'Please choose a different name' });
      if (db.prepare('select 1 from users where email=?').get(email)) return send(res, 409, { error: 'That email is already registered' });
      const r = db.prepare('insert into users(email,name,level,goals,hash,created,terms_at) values(?,?,?,?,?,?,?)').run(email, name, b.level || 'Intermediate', JSON.stringify(b.goals || []), hashPw(b.password), Date.now(), Date.now());
      const u = getUser(Number(r.lastInsertRowid));
      return send(res, 200, { token: sign(u), user: pub(u) });
    }
    if (p === '/config' && m === 'GET') return send(res, 200, { contactEmail: process.env.CONTACT_EMAIL || null });
    if (p === '/password/forgot' && m === 'POST') {
      const b = await readBody(req), u = db.prepare('select * from users where email=?').get(String(b.email || '').trim().toLowerCase());
      if (u && !u.banned) {
        const hits = (resetSends.get(u.id) || []).filter((t) => Date.now() - t < 3.6e6);
        if (hits.length < 3) {
          hits.push(Date.now()); resetSends.set(u.id, hits);
          const code = String(randomInt(100000, 1000000));
          db.prepare('insert into resets(user_id,code_hash,expires,attempts,created) values(?,?,?,0,?) on conflict(user_id) do update set code_hash=excluded.code_hash, expires=excluded.expires, attempts=0, created=excluded.created').run(u.id, hashCode(code), Date.now() + 15 * 60000, Date.now());
          sendMail({ to: u.email, subject: 'Your Cp Talks code', text: `Your Cp Talks password reset code is ${code}. It expires in 15 minutes. If you didn’t ask for it, you can ignore this email.` }).catch((e) => console.error('mail failed:', e.message));
        }
      }
      return send(res, 200, { ok: true }); // same answer whether or not the account exists
    }
    if (p === '/password/reset' && m === 'POST') {
      const b = await readBody(req), email = String(b.email || '').trim().toLowerCase(), u = db.prepare('select * from users where email=?').get(email), pw = String(b.password || '');
      if (pw.length < 6) return send(res, 400, { error: 'Password needs at least 6 characters' });
      const row = u && db.prepare('select * from resets where user_id=?').get(u.id), bad = () => send(res, 400, { error: 'That code is wrong or has expired' });
      if (!u || u.banned || !row || row.expires < Date.now() || row.attempts >= 5) return bad();
      if (!timingSafeEqual(Buffer.from(hashCode(String(b.code || ''))), Buffer.from(row.code_hash))) { db.prepare('update resets set attempts=attempts+1 where user_id=?').run(u.id); return bad(); }
      db.prepare('delete from resets where user_id=?').run(u.id); db.prepare('update users set hash=?, tv=tv+1 where id=?').run(hashPw(pw), u.id);
      fails.delete(email); kick(u.id); const nu = getUser(u.id);
      return send(res, 200, { token: sign(nu), user: pub(nu) });
    }
    if (p === '/admin' && m === 'GET') {
      if (!process.env.ADMIN_TOKEN) return send(res, 404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(adminHtml());
    }
    if (p.startsWith('/admin/api/')) {
      if (!process.env.ADMIN_TOKEN) return send(res, 404, { error: 'Not found' });
      if (!adminOk(req)) return send(res, 401, { error: 'Wrong admin token' });
      if (p === '/admin/api/reports' && m === 'GET') return send(res, 200, { reports: db.prepare(`select r.id, r.reason, r.context, r.created, a.name reporter, b.name reported, b.banned banned,
        (select count(*) from reports x where x.reported_id=r.reported_id) total from reports r left join users a on a.id=r.reporter_id left join users b on b.id=r.reported_id where r.status='open' order by r.id desc limit 100`).all() });
      if (p === '/admin/api/banned' && m === 'GET') return send(res, 200, { users: db.prepare('select id, name, email from users where banned=1 order by id desc').all() });
      const rs = p.match(/^\/admin\/api\/reports\/(\d+)\/(dismiss|ban)$/);
      if (rs && m === 'POST') {
        const r = db.prepare('select * from reports where id=?').get(+rs[1]); if (!r) return send(res, 404, { error: 'Report not found' });
        if (rs[2] === 'ban') { db.prepare('update users set banned=1, tv=tv+1 where id=?').run(r.reported_id); db.prepare("update reports set status='actioned', resolved=? where reported_id=? and status='open'").run(Date.now(), r.reported_id); kick(r.reported_id); }
        else db.prepare("update reports set status='dismissed', resolved=? where id=?").run(Date.now(), r.id);
        return send(res, 200, { ok: true });
      }
      const ub = p.match(/^\/admin\/api\/users\/(\d+)\/unban$/);
      if (ub && m === 'POST') { db.prepare('update users set banned=0 where id=?').run(+ub[1]); return send(res, 200, { ok: true }); }
      return send(res, 404, { error: 'Not found' });
    }
    if (p === '/login' && m === 'POST') {
      const b = await readBody(req), email = String(b.email || '').trim().toLowerCase(), u = db.prepare('select * from users where email=?').get(email), lock = lockLeft(email);
      if (lock) return send(res, 429, { error: `Too many attempts. Try again in ${Math.ceil(lock / 60000)} minute${lock > 60000 ? 's' : ''}.` });
      if (!u || !checkPw(String(b.password || ''), u.hash)) { failLogin(email); return send(res, 401, { error: 'Email or password is incorrect' }); }
      if (u.banned) return send(res, 403, { error: 'This account has been suspended. Contact support if you think this is a mistake.' });
      fails.delete(email);
      return send(res, 200, { token: sign(u), user: pub(u) });
    }
    const user = verify((req.headers.authorization || '').slice(7));
    if (!user) return send(res, 401, { error: 'Please log in again' });
    if (p === '/ice' && m === 'GET') {
      const servers = [{ urls: 'stun:stun.l.google.com:19302' }];
      if (process.env.TURN_URL && process.env.TURN_SECRET) { // coturn "use-auth-secret": short-lived credentials, nothing permanent in the app
        const username = `${Math.floor(Date.now() / 1000) + 3600}:${user.id}`;
        servers.push({ urls: process.env.TURN_URL.split(','), username, credential: createHmac('sha1', process.env.TURN_SECRET).update(username).digest('base64') });
      }
      return send(res, 200, { iceServers: servers });
    }
    if (p === '/account/delete' && m === 'POST') {
      const b = await readBody(req);
      if (!checkPw(String(b.password || ''), user.hash)) return send(res, 401, { error: 'Password is incorrect' });
      deleteUser(user.id); return send(res, 200, { ok: true });
    }
    if (p === '/activity' && m === 'GET') {
      const rows = db.prepare('select id, peer, peer_face, seconds, day, score from calls where user_id=? order by id desc limit 10').all(user.id);
      const week = []; // minutes spoken on each of the last 7 days, oldest first
      for (let i = 6; i >= 0; i--) { const d = day(new Date(Date.now() - i * 864e5)); week.push({ day: d, minutes: Math.round(db.prepare('select coalesce(sum(seconds),0) s from calls where user_id=? and day=?').get(user.id, d).s / 60) }); }
      return send(res, 200, { weekXp: weekXp(user.id), week, items: rows.map((r) => ({ id: r.id, peer: r.peer || 'Partner', face: r.peer_face || r.peer || 'Partner', day: r.day, seconds: r.seconds, score: r.score, xp: Math.round((r.seconds / 60) * 10) + 20 })) });
    }
    if (p === '/leaderboard' && m === 'GET') return send(res, 200, leaderboard(user.id, new URL(req.url, 'http://x').searchParams.get('scope') === 'friends' ? 'friends' : 'all'));
    if (p === '/challenge' && m === 'GET') {
      const d = day(), row = db.prepare('select score from challenges where user_id=? and day=?').get(user.id, d);
      return send(res, 200, { day: d, phrase: phraseFor(d), done: !!row, best: row ? row.score : null });
    }
    if (p === '/challenge' && m === 'POST') {
      const b = await readBody(req), d = day(), score = twisterScore(phraseFor(d), String(b.transcript || '').slice(0, 400)), xp = Math.round((score / 100) * 15);
      db.prepare('insert into challenges(user_id,day,score,xp) values(?,?,?,?) on conflict(user_id,day) do update set score=max(score,excluded.score), xp=max(xp,excluded.xp)').run(user.id, d, score, xp);
      const row = db.prepare('select score, xp from challenges where user_id=? and day=?').get(user.id, d);
      return send(res, 200, { score, best: row.score, xp: row.xp, phrase: phraseFor(d) });
    }
    if (p === '/friends' && m === 'GET') {
      const friends = db.prepare('select u.id, u.name, u.level, u.face from friends f join users u on u.id=f.friend_id where f.user_id=? order by u.name').all(user.id).map((f) => ({ ...f, face: f.face || f.name, online: (onlineUsers.get(f.id)?.size || 0) > 0 }));
      const requests = db.prepare('select u.id, u.name, u.face from friend_requests r join users u on u.id=r.from_id where r.to_id=?').all(user.id).map((r) => ({ ...r, face: r.face || r.name }));
      return send(res, 200, { friends, requests });
    }
    if (p === '/friends/request' && m === 'POST') {
      const b = await readBody(req);
      const t = b.userId ? getUser(+b.userId) : db.prepare('select * from users where email=?').get(String(b.email || '').trim().toLowerCase());
      if (t && t.id !== user.id && !blocked(user.id, t.id) && !isFriend(user.id, t.id)) {
        if (db.prepare('select 1 from friend_requests where from_id=? and to_id=?').get(t.id, user.id)) makeFriends(user.id, t.id);
        else db.prepare('insert or ignore into friend_requests(from_id,to_id) values(?,?)').run(user.id, t.id);
      }
      return send(res, 200, { ok: true }); // same answer whether or not the person exists
    }
    if ((p === '/friends/accept' || p === '/friends/decline') && m === 'POST') {
      const b = await readBody(req), from = +b.userId;
      if (db.prepare('select 1 from friend_requests where from_id=? and to_id=?').get(from, user.id)) { if (p.endsWith('accept')) makeFriends(user.id, from); else db.prepare('delete from friend_requests where from_id=? and to_id=?').run(from, user.id); }
      return send(res, 200, { ok: true });
    }
    const rmf = p.match(/^\/friends\/(\d+)$/);
    if (rmf && m === 'DELETE') { const q = db.prepare('delete from friends where user_id=? and friend_id=?'); q.run(user.id, +rmf[1]); q.run(+rmf[1], user.id); return send(res, 200, { ok: true }); }
    if (p === '/progress' && m === 'GET') return send(res, 200, progress(user.id));
    if (p === '/report' && m === 'POST') {
      const b = await readBody(req), target = +b.userId;
      if (!target || target === user.id || !getUser(target)) return send(res, 400, { error: 'Unknown user' });
      if (!REASONS.includes(b.reason)) return send(res, 400, { error: 'Choose a reason' });
      db.prepare('insert into reports(reporter_id,reported_id,reason,context,created) values(?,?,?,?,?)').run(user.id, target, b.reason, String(b.context || '').slice(0, 300), Date.now());
      if (b.block) db.prepare('insert or ignore into blocks(user_id,blocked_id) values(?,?)').run(user.id, target);
      return send(res, 200, { ok: true });
    }
    if (p === '/block' && m === 'POST') {
      const b = await readBody(req), target = +b.userId;
      if (!target || target === user.id || !getUser(target)) return send(res, 400, { error: 'Unknown user' });
      db.prepare('insert or ignore into blocks(user_id,blocked_id) values(?,?)').run(user.id, target);
      return send(res, 200, { ok: true });
    }
    if (p === '/blocks' && m === 'GET') return send(res, 200, { blocks: db.prepare('select u.id, u.name from blocks b join users u on u.id=b.blocked_id where b.user_id=?').all(user.id) });
    const unb = p.match(/^\/block\/(\d+)$/);
    if (unb && m === 'DELETE') { db.prepare('delete from blocks where user_id=? and blocked_id=?').run(user.id, +unb[1]); return send(res, 200, { ok: true }); }
    if (p === '/rooms' && m === 'GET') return send(res, 200, { rooms: roomList() });
    if (p === '/me' && m === 'PATCH') {
      const b = await readBody(req), name = b.name === undefined ? user.name : String(b.name).trim().slice(0, 30), level = b.level === undefined ? user.level : b.level;
      if (!name) return send(res, 400, { error: 'Enter your name' });
      if (hasProfanity(name)) return send(res, 400, { error: 'Please choose a different name' });
      if (!['Beginner', 'Intermediate', 'Advanced'].includes(level)) return send(res, 400, { error: 'Choose a level' });
      const goals = Array.isArray(b.goals) ? b.goals.filter((g) => ['Interviews', 'Exams', 'College', 'Travel', 'Confidence'].includes(g)).slice(0, 5) : JSON.parse(user.goals || '[]');
      let face = user.face || null, lang = user.lang || 'English';
      if (b.face !== undefined) { if (b.face === null || b.face === '') face = null; else if (typeof b.face === 'string' && /^[A-Za-z0-9 _:-]{1,32}$/.test(b.face)) face = b.face; else return send(res, 400, { error: 'Invalid avatar' }); }
      if (b.lang !== undefined) { if (!LANGS.includes(b.lang)) return send(res, 400, { error: 'Choose a language from the list' }); lang = b.lang; }
      db.prepare('update users set name=?, level=?, goals=?, face=?, lang=? where id=?').run(name, level, JSON.stringify(goals), face, lang, user.id);
      const fresh = getUser(user.id); for (const sid of onlineUsers.get(user.id) || []) { const sk = io.sockets.sockets.get(sid); if (sk) sk.data.user = fresh; } // matching uses the new level straight away
      return send(res, 200, { user: pub(fresh) });
    }
    if (p === '/password/change' && m === 'POST') {
      const b = await readBody(req), pw = String(b.password || '');
      if (!checkPw(String(b.current || ''), user.hash)) return send(res, 400, { error: 'Your current password is incorrect' });
      if (pw.length < 6) return send(res, 400, { error: 'Password needs at least 6 characters' });
      db.prepare('update users set hash=?, tv=tv+1 where id=?').run(hashPw(pw), user.id); kick(user.id); const nu = getUser(user.id);
      return send(res, 200, { token: sign(nu), user: pub(nu) }); // everyone else using the old password is signed out
    }
    if (p === '/me' && m === 'GET') return send(res, 200, { user: pub(user), stats: stats(user.id) });
    if (p === '/calls' && m === 'POST') {
      const b = await readBody(req), s = Math.max(0, Math.min(14400, Math.round(+b.seconds || 0))), mt = b.metrics || {};
      const num = (v, max) => Math.max(0, Math.min(max, Math.round(+v || 0)));
      const share = mt.share == null ? null : num(mt.share, 100);
      db.prepare('insert into calls(user_id,peer,seconds,day,score,words,fillers,sentences,uniq,share,react,peer_face) values(?,?,?,?,?,?,?,?,?,?,?,?)').run(user.id, String(b.peer || '').slice(0, 30), s, day(),
        Number.isFinite(+b.score) && b.score !== null && b.score !== '' ? num(b.score, 100) : null, num(mt.words, 5000), num(mt.fillers, 500), num(mt.sentences, 500), num(mt.uniq, 3000), share, +mt.react > 0 ? num(mt.react, 30000) : null, String(b.peerFace || '').replace(/[^A-Za-z0-9 _:-]/g, '').slice(0, 32) || null);
      let saved = 0;
      for (const mo of (Array.isArray(b.moments) ? b.moments : []).slice(0, 10)) {
        const before = clean(String(mo?.before || '').trim().slice(0, 200)), after = clean(String(mo?.after || '').trim().slice(0, 200));
        if (before && after && before.toLowerCase() !== after.toLowerCase()) saved += Number(db.prepare('insert or ignore into mistakes(user_id,type,before,after,created) values(?,?,?,?,?)').run(user.id, String(mo.type || 'Grammar').slice(0, 20), before, after, Date.now()).changes);
      }
      let credited = 0; // Word Quest: using saved words in a real call (30 s+) counts as a review, max 5 words a day
      if (s >= 30 && Array.isArray(b.used)) {
        const today = day(); let doneToday = db.prepare('select count(*) c from quest_log where user_id=? and day=?').get(user.id, today).c;
        for (const raw of [...new Set(b.used.map((x) => String(x).toLowerCase().trim().slice(0, 40)))].slice(0, 10)) {
          if (doneToday >= 5) break;
          const w = db.prepare('select * from words where user_id=? and word=?').get(user.id, raw); if (!w) continue;
          if (!Number(db.prepare('insert or ignore into quest_log(user_id,word_id,day) values(?,?,?)').run(user.id, w.id, today).changes)) continue;
          if (w.due <= Date.now()) { const n = schedule(w, 'good'); db.prepare('update words set due=?, ivl=?, ease=?, reps=? where id=?').run(n.due, n.ivl, n.ease, n.reps, w.id); }
          credited++; doneToday++;
        }
      }
      return send(res, 200, { ok: true, mistakesSaved: saved, questCredited: credited });
    }
    if (p === '/review-call' && m === 'POST') {
      const b = await readBody(req), now = Date.now(), hits = (reviewRate.get(user.id) || []).filter((t) => now - t < 3.6e6);
      const utts = (Array.isArray(b.utterances) ? b.utterances : []).map((x) => String(x).trim().slice(0, 300)).filter((x) => x.split(/\s+/).length >= 2).slice(-30);
      if (!utts.length) return send(res, 200, { source: 'none', corrections: [], highlight: '', saved: 0 });
      if (hits.length >= 12) return send(res, 429, { error: 'You’ve reached the hourly limit for call reviews. Try again a little later.' });
      hits.push(now); reviewRate.set(user.id, hits);
      const r = await reviewCall(user, utts); let saved = 0;
      for (const c of r.corrections) {
        saved += Number(db.prepare('insert or ignore into mistakes(user_id,type,before,after,why,created) values(?,?,?,?,?,?)').run(user.id, c.type, c.before, c.after, c.why, now).changes);
        db.prepare("update mistakes set why=? where user_id=? and before=? and (why is null or why='')").run(c.why, user.id, c.before);
      }
      return send(res, 200, { ...r, saved });
    }
    if (p === '/fixit' && m === 'GET') {
      const rows = db.prepare('select id, type, before from mistakes where user_id=? and due<=? order by due, id limit 5').all(user.id, Date.now());
      return send(res, 200, { due: dueMistakes(user.id), total: db.prepare('select count(*) c from mistakes where user_id=?').get(user.id).c, cards: rows });
    }
    if (p === '/fixit' && m === 'POST') {
      const b = await readBody(req), w = db.prepare('select * from mistakes where id=? and user_id=?').get(+b.id, user.id);
      if (!w) return send(res, 404, { error: 'Mistake not found' });
      const answer = String(b.answer || '').slice(0, 300), A = norm(w.after), B = norm(w.before), X = norm(answer);
      const added = A.filter((x) => !B.includes(x)), removed = B.filter((x) => !A.includes(x));
      const score = twisterScore(w.after, answer);
      const passed = score >= 85 && added.every((x) => X.includes(x)) && removed.every((x) => !X.includes(x)); // repeating the mistake never passes
      const wasDue = w.due <= Date.now(), n = schedule(w, passed ? 'good' : 'again');
      db.prepare('update mistakes set due=?, ivl=?, ease=?, reps=? where id=?').run(n.due, n.ivl, n.ease, n.reps, w.id);
      if (wasDue && passed) db.prepare('insert into fix_log(user_id,day,n) values(?,?,1) on conflict(user_id,day) do update set n=n+1').run(user.id, day());
      return send(res, 200, { score, passed, correct: w.after, why: w.why || '', days: n.ivl, due: dueMistakes(user.id) });
    }
    if (p === '/fingerprint' && m === 'GET') { const avg = styleAvg(user.id); return send(res, 200, { ...fpFor(user.id), style: { avg, label: styleLabel(avg) } }); }
    if (p === '/quest' && m === 'GET') {
      const today = day();
      const words = db.prepare('select id, word, context from words where user_id=? and id not in (select word_id from quest_log where user_id=? and day=?) order by due asc, id asc limit 3').all(user.id, user.id, today);
      return send(res, 200, { words, creditedToday: db.prepare('select count(*) c from quest_log where user_id=? and day=?').get(user.id, today).c });
    }
    if (p === '/goal' && m === 'GET') return send(res, 200, { goal: db.prepare('select type, date, minutes from goals where user_id=?').get(user.id) || null });
    if (p === '/goal' && m === 'POST') {
      const b = await readBody(req), mins = Math.round(+b.minutes);
      if (!GOAL_TYPES.includes(b.type)) return send(res, 400, { error: 'Choose a goal' });
      if (!(mins >= 5 && mins <= 60)) return send(res, 400, { error: 'Daily practice must be between 5 and 60 minutes' });
      if (b.date != null && b.date !== '' && (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || Number.isNaN(Date.parse(b.date)) || b.date < day())) return send(res, 400, { error: 'Pick a date in the future (YYYY-MM-DD)' });
      db.prepare('insert into goals(user_id,type,date,minutes) values(?,?,?,?) on conflict(user_id) do update set type=excluded.type, date=excluded.date, minutes=excluded.minutes').run(user.id, b.type, b.date || null, mins);
      return send(res, 200, { ok: true });
    }
    if (p === '/goal' && m === 'DELETE') { db.prepare('delete from goals where user_id=?').run(user.id); return send(res, 200, { ok: true }); }
    if (p === '/plan' && m === 'GET') {
      const today = day(), n = (sql, ...a) => db.prepare(sql).get(...a);
      return send(res, 200, { goal: n('select type, date, minutes from goals where user_id=?', user.id) || null, ...buildPlan({
        goal: n('select type, date, minutes from goals where user_id=?', user.id), today,
        talkedMin: Math.floor(n('select coalesce(sum(seconds),0) s from calls where user_id=? and day=?', user.id, today).s / 60),
        due: n('select count(*) c from words where user_id=? and due<=?', user.id, Date.now()).c, reviewedToday: n('select coalesce(sum(n),0) c from review_log where user_id=? and day=?', user.id, today).c,
        fixes: dueMistakes(user.id), fixedToday: n('select coalesce(sum(n),0) c from fix_log where user_id=? and day=?', user.id, today).c,
        twisterDone: !!n('select 1 x from challenges where user_id=? and day=?', user.id, today), recent: fpFor(user.id).recent }) });
    }
    if (p === '/words' && m === 'GET') return send(res, 200, { words: db.prepare('select id,word,context,created from words where user_id=? order by id desc').all(user.id) });
    if (p === '/words' && m === 'POST') {
      const b = await readBody(req), w = String(b.word || '').toLowerCase().trim();
      if (w.length < 2 || w.length > 40) return send(res, 400, { error: 'Invalid word' });
      db.prepare('insert or ignore into words(user_id,word,context,created) values(?,?,?,?)').run(user.id, w, String(b.context || '').slice(0, 200), Date.now());
      return send(res, 200, { ok: true });
    }
    if (p === '/tutor' && m === 'POST') {
      const b = await readBody(req);
      let msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-12).map((x) => ({ role: x?.role === 'assistant' ? 'assistant' : 'user', content: String(x?.content || '').slice(0, 600) })).filter((x) => x.content);
      while (msgs.length && msgs[0].role !== 'user') msgs.shift();
      if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'Write a message first' });
      const now = Date.now(), hits = (rate.get(user.id) || []).filter((t) => now - t < 3.6e6);
      if (hits.length >= 40) return send(res, 429, { error: 'You’ve reached the hourly limit with Cody. Take a short break and come back.' });
      hits.push(now); rate.set(user.id, hits);
      return send(res, 200, await tutorReply(user, msgs));
    }
    if (p === '/review' && m === 'GET') {
      const now = Date.now(), total = db.prepare('select count(*) c from words where user_id=? and due<=?').get(user.id, now).c;
      const rows = db.prepare('select id, word, context from words where user_id=? and due<=? order by due, id limit 10').all(user.id, now);
      return send(res, 200, { due: total, cards: rows.map((r) => { const sentence = blank(r.context, r.word); return { id: r.id, word: r.word, sentence, cloze: !!sentence, context: r.context }; }) });
    }
    if (p === '/review' && m === 'POST') {
      const b = await readBody(req);
      if (!['again', 'good', 'easy'].includes(b.grade)) return send(res, 400, { error: 'Choose how well you knew it' });
      const w = db.prepare('select * from words where id=? and user_id=?').get(+b.id, user.id);
      if (!w) return send(res, 404, { error: 'Word not found' });
      const wasDue = w.due <= Date.now(), n = schedule(w, b.grade);
      db.prepare('update words set due=?, ivl=?, ease=?, reps=? where id=?').run(n.due, n.ivl, n.ease, n.reps, w.id);
      if (wasDue && b.grade !== 'again') db.prepare('insert into review_log(user_id,day,n) values(?,?,1) on conflict(user_id,day) do update set n=n+1').run(user.id, day()); // XP only for due words, once each: no farming
      return send(res, 200, { days: n.ivl, due: db.prepare('select count(*) c from words where user_id=? and due<=?').get(user.id, Date.now()).c });
    }
    const del = p.match(/^\/words\/(\d+)$/);
    if (del && m === 'DELETE') { db.prepare('delete from words where id=? and user_id=?').run(+del[1], user.id); return send(res, 200, { ok: true }); }
    return send(res, 404, { error: 'Not found' });
  } catch (e) { console.error(e); return send(res, 500, { error: 'Server error' }); }
});

const io = new Server(http, { cors: { origin: '*' } });
const queue = new Map(), pairs = new Map();
const score = (a, b) => (a.mood === b.mood ? 2 : 0) + (a.level === b.level ? 1 : 0) + styleBonus(a.style, b.style);

const THEMES = [
  { theme: 'cafe', title: 'Weekend Café', topic: 'Easy, friendly chat about food, friends and weekends' },
  { theme: 'arena', title: 'Debate Arena', topic: 'Pick a side and argue it politely' },
  { theme: 'campfire', title: 'Story Campfire', topic: 'Take turns telling stories' },
  { theme: 'studio', title: 'Interview Studio', topic: 'Practise answers in a mock interview' },
];
const MAX = 4, rooms = new Map(), memberRoom = new Map();
let roomSeq = 0;
function ensureRooms() {
  for (const t of THEMES) {
    const inst = [...rooms.values()].filter((r) => r.theme === t.theme);
    if (!inst.some((r) => r.members.size < MAX)) { const id = `${t.theme}-${++roomSeq}`; rooms.set(id, { id, ...t, members: new Map() }); }
    for (const e of inst.filter((r) => r.members.size === 0)) {
      const others = [...rooms.values()].filter((r) => r.theme === t.theme && r !== e);
      if (others.some((r) => r.members.size < MAX)) rooms.delete(e.id);
    }
  }
}
const roomList = () => { ensureRooms(); return [...rooms.values()].map((r) => ({ id: r.id, theme: r.theme, title: r.title, topic: r.topic, count: r.members.size, max: MAX })); };
function pairDirect(a, b) {
  const ua = io.sockets.sockets.get(a).data.user, ub = io.sockets.sockets.get(b).data.user;
  pairs.set(a, b); pairs.set(b, a);
  io.to(a).emit('matched', { peerId: b, initiator: true, peer: { name: ub.name, face: faceOf(ub), level: ub.level, userId: ub.id } });
  io.to(b).emit('matched', { peerId: a, initiator: false, peer: { name: ua.name, face: faceOf(ua), level: ua.level, userId: ua.id } });
}
function leaveRoom(id) {
  const rid = memberRoom.get(id); if (!rid) return;
  memberRoom.delete(id);
  const r = rooms.get(rid); if (!r) return;
  r.members.delete(id);
  io.sockets.sockets.get(id)?.leave(rid);
  io.to(rid).emit('room:peer-left', { id });
  io.emit('rooms', roomList());
}

io.use((s, next) => { const u = verify(s.handshake.auth?.token); if (!u) return next(new Error('auth')); s.data.user = u; next(); });

function pair(id, peerId) {
  const a = queue.get(id), b = queue.get(peerId);
  queue.delete(id); queue.delete(peerId); pairs.set(id, peerId); pairs.set(peerId, id);
  io.to(id).emit('matched', { peerId, initiator: true, peer: { name: b.name, face: b.face, level: b.level, userId: b.userId } });
  io.to(peerId).emit('matched', { peerId: id, initiator: false, peer: { name: a.name, face: a.face, level: a.level, userId: a.userId } });
}
function leave(id) {
  queue.delete(id);
  for (const [k, v] of invites) if (v.fromSock === id || v.toSock === id) invites.delete(k);
  const peer = pairs.get(id);
  if (peer) { pairs.delete(id); pairs.delete(peer); io.to(peer).emit('peer-left'); }
}

io.on('connection', (s) => {
  io.emit('online', io.engine.clientsCount);
  const uid = s.data.user.id; if (!onlineUsers.has(uid)) onlineUsers.set(uid, new Set()); onlineUsers.get(uid).add(s.id);
  const free = (sid) => !pairs.has(sid) && !memberRoom.has(sid);
  s.on('invite', ({ userId } = {}) => {
    const me = s.data.user, tid = +userId, targets = onlineUsers.get(tid);
    const toSock = targets && [...targets].find(free);
    if (!isFriend(me.id, tid) || blocked(me.id, tid) || !toSock || !free(s.id)) return s.emit('invite:unavailable');
    leave(s.id);
    invites.set(me.id + ':' + tid, { fromSock: s.id, toSock, exp: Date.now() + 30000 });
    io.to(toSock).emit('invited', { from: { userId: me.id, name: me.name } });
  });
  s.on('invite:accept', ({ userId } = {}) => {
    const key = +userId + ':' + uid, inv = invites.get(key);
    if (!inv || inv.exp < Date.now() || inv.toSock !== s.id || !io.sockets.sockets.has(inv.fromSock) || pairs.has(inv.fromSock)) { invites.delete(key); return s.emit('invite:unavailable'); }
    invites.delete(key); leave(s.id); leaveRoom(s.id); pairDirect(inv.fromSock, s.id);
  });
  s.on('invite:decline', ({ userId } = {}) => { const key = +userId + ':' + uid, inv = invites.get(key); if (inv) { invites.delete(key); io.to(inv.fromSock).emit('invite:declined'); } });
  s.on('invite:cancel', () => { for (const [k, v] of invites) if (v.fromSock === s.id) { invites.delete(k); io.to(v.toSock).emit('invite:cancelled'); } });
  s.on('find', (p) => {
    leave(s.id); leaveRoom(s.id);
    const u = s.data.user, me = { userId: u.id, name: u.name, face: faceOf(u), level: u.level, mood: p?.mood, style: styleAvg(u.id) };
    queue.set(s.id, me);
    let best = null, top = -1;
    for (const [id, q] of queue) { if (id === s.id || q.userId === u.id || blocked(u.id, q.userId)) continue; const sc = score(me, q); if (sc > top) { top = sc; best = id; } }
    if (best) pair(s.id, best);
  });
  s.on('signal', ({ to, data }) => { if (pairs.get(s.id) === to) io.to(to).emit('signal', { from: s.id, data }); });
  s.on('caption', ({ to, text, final }) => { if (pairs.get(s.id) === to) io.to(to).emit('caption', { text: clean(String(text || '').slice(0, 400)), final: !!final }); });
  s.on('room:join', ({ id } = {}) => {
    leave(s.id); leaveRoom(s.id);
    const r = rooms.get(id);
    if (!r) return s.emit('room:error', { message: 'That room no longer exists' });
    if (r.members.size >= MAX) return s.emit('room:error', { message: 'That room is full. Try another one.' });
    const me = { id: s.id, name: s.data.user.name, face: faceOf(s.data.user), userId: s.data.user.id }, others = [...r.members.values()];
    if (others.some((x) => blocked(me.userId, x.userId))) return s.emit('room:error', { message: 'That room isn’t available right now. Try another one.' });
    r.members.set(s.id, me); memberRoom.set(s.id, id); s.join(id);
    s.emit('room:joined', { room: { id: r.id, theme: r.theme, title: r.title, topic: r.topic }, members: others });
    s.to(id).emit('room:peer-joined', me);
    io.emit('rooms', roomList());
  });
  s.on('rsignal', ({ to, data }) => { const rid = memberRoom.get(s.id); if (rid && memberRoom.get(to) === rid) io.to(to).emit('rsignal', { from: s.id, data }); });
  s.on('room:leave', () => leaveRoom(s.id));
  s.on('leave', () => leave(s.id));
  s.on('disconnect', () => { const set = onlineUsers.get(uid); if (set) { set.delete(s.id); if (!set.size) onlineUsers.delete(uid); } leave(s.id); leaveRoom(s.id); io.emit('online', io.engine.clientsCount); });
});

http.listen(process.env.PORT || 3000, () => console.log('Cp Talks server on :' + (process.env.PORT || 3000)));
