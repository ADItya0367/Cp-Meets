import { DatabaseSync } from 'node:sqlite';
export const db = new DatabaseSync(process.env.DB_FILE || 'cptalks.db');
db.exec(`
create table if not exists users(id integer primary key, email text unique, name text, level text, goals text, hash text, created integer);
create table if not exists calls(id integer primary key, user_id integer, peer text, seconds integer, day text);
create table if not exists words(id integer primary key, user_id integer, word text, context text, created integer, unique(user_id, word));
`);
try { db.exec('alter table calls add column score integer'); } catch {}
db.exec(`
create table if not exists blocks(user_id integer, blocked_id integer, primary key(user_id, blocked_id));
create table if not exists reports(id integer primary key, reporter_id integer, reported_id integer, reason text, context text, created integer);
`);
db.exec(`
create table if not exists friends(user_id integer, friend_id integer, primary key(user_id, friend_id));
create table if not exists friend_requests(from_id integer, to_id integer, primary key(from_id, to_id));
create table if not exists challenges(id integer primary key, user_id integer, day text, score integer, xp integer, unique(user_id, day));
`);
try { db.exec('alter table users add column terms_at integer'); } catch {}
for (const c of ['due integer default 0', 'ivl integer default 0', 'ease real default 2.5', 'reps integer default 0']) { try { db.exec('alter table words add column ' + c); } catch {} }
db.exec('create table if not exists review_log(user_id integer, day text, n integer, primary key(user_id, day));');
for (const c of ['words integer', 'fillers integer', 'sentences integer', 'uniq integer', 'share integer']) { try { db.exec('alter table calls add column ' + c); } catch {} }
db.exec(`
create table if not exists mistakes(id integer primary key, user_id integer, type text, before text, after text, created integer, due integer default 0, ivl integer default 0, ease real default 2.5, reps integer default 0, unique(user_id, before));
create table if not exists fix_log(user_id integer, day text, n integer, primary key(user_id, day));
`);
try { db.exec('alter table calls add column react integer'); } catch {}
db.exec(`
create table if not exists quest_log(user_id integer, word_id integer, day text, primary key(user_id, word_id, day));
create table if not exists goals(user_id integer primary key, type text, date text, minutes integer);
`);
try { db.exec('alter table mistakes add column why text'); } catch {}
for (const c of ['banned integer default 0', 'tv integer default 0']) { try { db.exec('alter table users add column ' + c); } catch {} }
for (const c of ["status text default 'open'", 'resolved integer']) { try { db.exec('alter table reports add column ' + c); } catch {} }
db.exec('create table if not exists resets(user_id integer primary key, code_hash text, expires integer, attempts integer default 0, created integer);');
for (const c of ['face text', "lang text default 'English'"]) { try { db.exec('alter table users add column ' + c); } catch {} }
try { db.exec('alter table calls add column peer_face text'); } catch {}
