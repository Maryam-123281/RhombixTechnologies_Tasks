// social-network.js - COMPLETE social network in ONE file (backend + database + frontend).
// Run:  npm install express better-sqlite3 ws bcryptjs jsonwebtoken multer   then   node social-network.js
// Sections: 0 Database | 1 Setup | 2 Helpers | 3 Auth | 4 Profiles | 5 Friends | 6 Posts | 7 Notifications | 8 WebSockets | 9 Frontend (HTML, CSS, browser JS)
const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { WebSocketServer } = require('ws');
// ---------- DATABASE: SQLite tables are created automatically ----------
const Database = require('better-sqlite3');
const db = new Database('social.db');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bio TEXT DEFAULT '',
  avatar TEXT,                                  -- file name inside /uploads
  profile_visibility TEXT DEFAULT 'public',     -- 'public' or 'friends'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT DEFAULT '',
  media TEXT,                                   -- uploaded file name (optional)
  media_type TEXT,                              -- 'image' or 'video'
  visibility TEXT DEFAULT 'public',             -- 'public' or 'friends'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS likes (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)                -- one like per user per post
);
CREATE TABLE IF NOT EXISTS friendships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending',                -- 'pending' or 'accepted'
  UNIQUE (requester_id, addressee_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  is_read INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);




// ---------- 1. Setup ----------
const SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.json());
// The frontend files are served from strings defined in section 9 at the bottom of this file.
app.get('/', (req, res) => res.type('html').send(PAGE_HTML));
app.get('/style.css', (req, res) => res.type('css').send(PAGE_CSS));
app.get('/app.js', (req, res) => res.type('js').send('(' + browserCode.toString() + ')();'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// File uploads: saved to /uploads with a random name; only images/videos, max 20 MB.
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, 'uploads'),
    filename: (req, file, cb) =>
      cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, /^(image|video)\//.test(file.mimetype)),
});
require('fs').mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

// ---------- 2. Helpers ----------
// Middleware: reads "Authorization: Bearer <token>" and sets req.userId.
function auth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    req.userId = jwt.verify(token, SECRET).id;
    next();
  } catch {
    res.status(401).json({ error: 'Please log in' });
  }
}

// Are two users friends? (an accepted request in either direction)
function areFriends(a, b) {
  return !!db.prepare(`SELECT 1 FROM friendships WHERE status='accepted' AND
    ((requester_id=? AND addressee_id=?) OR (requester_id=? AND addressee_id=?))`).get(a, b, b, a);
}

// IDs of all friends of a user.
function friendIds(userId) {
  return db.prepare(`SELECT CASE WHEN requester_id=? THEN addressee_id ELSE requester_id END AS id
    FROM friendships WHERE status='accepted' AND (requester_id=? OR addressee_id=?)`)
    .all(userId, userId, userId).map((r) => r.id);
}

// PRIVACY RULE for posts: owner and friends see everything;
// strangers see only 'public' posts of users whose profile is public.
function canSeePost(post, viewerId) {
  if (post.user_id === viewerId || areFriends(post.user_id, viewerId)) return true;
  const owner = db.prepare('SELECT profile_visibility FROM users WHERE id=?').get(post.user_id);
  return post.visibility === 'public' && owner.profile_visibility === 'public';
}

// Base query for posts, including author info and like/comment counts.
const POST_SELECT = `SELECT p.*, u.username, u.display_name, u.avatar,
  (SELECT COUNT(*) FROM likes WHERE post_id=p.id) AS like_count,
  (SELECT COUNT(*) FROM comments WHERE post_id=p.id) AS comment_count,
  EXISTS(SELECT 1 FROM likes WHERE post_id=p.id AND user_id=@me) AS liked
  FROM posts p JOIN users u ON u.id=p.user_id`;

// Store a notification and push it live if the user is online.
function notify(userId, text) {
  if (!userId) return;
  const info = db.prepare('INSERT INTO notifications (user_id, text) VALUES (?, ?)').run(userId, text);
  sendTo(userId, { type: 'notification', id: info.lastInsertRowid, text });
}
const nameOf = (id) => db.prepare('SELECT display_name FROM users WHERE id=?').get(id).display_name;

// ---------- 3. Auth ----------
app.post('/api/register', (req, res) => {
  const { username, password, display_name } = req.body;
  if (!username || !password || password.length < 6)
    return res.status(400).json({ error: 'Username and a password of 6+ characters are required' });
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username))
    return res.status(400).json({ error: 'Username already taken' });
  const info = db.prepare('INSERT INTO users (username, password_hash, display_name) VALUES (?,?,?)')
    .run(username, bcrypt.hashSync(password, 10), display_name || username);
  res.json({ token: jwt.sign({ id: info.lastInsertRowid }, SECRET, { expiresIn: '7d' }) });
});

app.post('/api/login', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username=?').get(req.body.username);
  if (!user || !bcrypt.compareSync(req.body.password || '', user.password_hash))
    return res.status(400).json({ error: 'Wrong username or password' });
  res.json({ token: jwt.sign({ id: user.id }, SECRET, { expiresIn: '7d' }) });
});

// ---------- 4. Profiles & privacy settings ----------
const PUBLIC_FIELDS = 'id, username, display_name, bio, avatar, profile_visibility';

app.get('/api/me', auth, (req, res) => {
  res.json(db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id=?`).get(req.userId));
});

// Update own profile + privacy setting.
app.put('/api/me', auth, (req, res) => {
  const { display_name, bio, profile_visibility } = req.body;
  if (!display_name) return res.status(400).json({ error: 'Display name is required' });
  const vis = profile_visibility === 'friends' ? 'friends' : 'public';
  db.prepare('UPDATE users SET display_name=?, bio=?, profile_visibility=? WHERE id=?')
    .run(display_name, bio || '', vis, req.userId);
  res.json({ ok: true });
});

app.post('/api/me/avatar', auth, upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose an image' });
  db.prepare('UPDATE users SET avatar=? WHERE id=?').run(req.file.filename, req.userId);
  res.json({ avatar: req.file.filename });
});

// Search users by name.
app.get('/api/users', auth, (req, res) => {
  const q = `%${req.query.q || ''}%`;
  res.json(db.prepare(`SELECT id, username, display_name, avatar FROM users
    WHERE id != ? AND (username LIKE ? OR display_name LIKE ?) LIMIT 20`).all(req.userId, q, q));
});

// View a profile. Private profiles show only the name/avatar to non-friends.
app.get('/api/users/:id', auth, (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id=?`).get(id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const isMe = id === req.userId;
  const friends = isMe || areFriends(id, req.userId);
  const rel = db.prepare(`SELECT * FROM friendships WHERE status='pending' AND
    ((requester_id=? AND addressee_id=?) OR (requester_id=? AND addressee_id=?))`).get(req.userId, id, id, req.userId);
  user.relationship = isMe ? 'me' : friends ? 'friends'
    : rel ? (rel.requester_id === req.userId ? 'request_sent' : 'request_received') : 'none';
  user.restricted = user.profile_visibility === 'friends' && !friends;
  if (user.restricted) user.bio = '';
  res.json(user);
});

// Posts on someone's profile (privacy rules applied).
app.get('/api/users/:id/posts', auth, (req, res) => {
  const posts = db.prepare(`${POST_SELECT} WHERE p.user_id=@owner ORDER BY p.id DESC`)
    .all({ me: req.userId, owner: Number(req.params.id) });
  res.json(posts.filter((p) => canSeePost(p, req.userId)));
});

// ---------- 5. Friends ----------
// Returns my friends and the requests I have received.
app.get('/api/friends', auth, (req, res) => {
  const friends = db.prepare(`SELECT id, username, display_name, avatar FROM users
    WHERE id IN (${friendIds(req.userId).join(',') || 'NULL'})`).all();
  const requests = db.prepare(`SELECT u.id, u.username, u.display_name, u.avatar FROM friendships f
    JOIN users u ON u.id=f.requester_id WHERE f.addressee_id=? AND f.status='pending'`).all(req.userId);
  res.json({ friends, requests });
});

app.post('/api/friends/request/:id', auth, (req, res) => {
  const other = Number(req.params.id);
  if (other === req.userId) return res.status(400).json({ error: "You can't add yourself" });
  const exists = db.prepare(`SELECT 1 FROM friendships WHERE
    (requester_id=? AND addressee_id=?) OR (requester_id=? AND addressee_id=?)`).get(req.userId, other, other, req.userId);
  if (exists) return res.status(400).json({ error: 'Request already exists' });
  db.prepare('INSERT INTO friendships (requester_id, addressee_id) VALUES (?,?)').run(req.userId, other);
  notify(other, `${nameOf(req.userId)} sent you a friend request`);
  sendTo(other, { type: 'friends_changed' });
  res.json({ ok: true });
});

// :id = the user who sent me the request.
app.post('/api/friends/accept/:id', auth, (req, res) => {
  const info = db.prepare(`UPDATE friendships SET status='accepted'
    WHERE requester_id=? AND addressee_id=? AND status='pending'`).run(Number(req.params.id), req.userId);
  if (!info.changes) return res.status(404).json({ error: 'No such request' });
  notify(Number(req.params.id), `${nameOf(req.userId)} accepted your friend request`);
  sendTo(Number(req.params.id), { type: 'friends_changed' });
  res.json({ ok: true });
});

// Unfriend, decline, or cancel a request - all just delete the row.
app.delete('/api/friends/:id', auth, (req, res) => {
  const other = Number(req.params.id);
  db.prepare(`DELETE FROM friendships WHERE
    (requester_id=? AND addressee_id=?) OR (requester_id=? AND addressee_id=?)`).run(req.userId, other, other, req.userId);
  sendTo(other, { type: 'friends_changed' });
  res.json({ ok: true });
});

// ---------- 6. Posts, likes, comments ----------
// Feed = my posts + my friends' posts.
app.get('/api/feed', auth, (req, res) => {
  const ids = [req.userId, ...friendIds(req.userId)].join(',');
  res.json(db.prepare(`${POST_SELECT} WHERE p.user_id IN (${ids}) ORDER BY p.id DESC LIMIT 50`).all({ me: req.userId }));
});

app.post('/api/posts', auth, upload.single('media'), (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content && !req.file) return res.status(400).json({ error: 'Write something or attach a file' });
  const mediaType = req.file ? (req.file.mimetype.startsWith('video') ? 'video' : 'image') : null;
  const vis = req.body.visibility === 'friends' ? 'friends' : 'public';
  db.prepare('INSERT INTO posts (user_id, content, media, media_type, visibility) VALUES (?,?,?,?,?)')
    .run(req.userId, content, req.file?.filename || null, mediaType, vis);
  refreshFeeds(req.userId);
  res.json({ ok: true });
});

app.delete('/api/posts/:id', auth, (req, res) => {
  db.prepare('DELETE FROM posts WHERE id=? AND user_id=?').run(Number(req.params.id), req.userId);
  refreshFeeds(req.userId);
  res.json({ ok: true });
});

// Load a post and check the viewer is allowed to see it (used by like/comment routes).
function getVisiblePost(req, res) {
  const post = db.prepare('SELECT * FROM posts WHERE id=?').get(Number(req.params.id));
  if (!post || !canSeePost(post, req.userId)) { res.status(404).json({ error: 'Post not found' }); return null; }
  return post;
}

// Like / unlike (toggle).
app.post('/api/posts/:id/like', auth, (req, res) => {
  const post = getVisiblePost(req, res); if (!post) return;
  const del = db.prepare('DELETE FROM likes WHERE post_id=? AND user_id=?').run(post.id, req.userId);
  if (!del.changes) {
    db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?,?)').run(post.id, req.userId);
    if (post.user_id !== req.userId) notify(post.user_id, `${nameOf(req.userId)} liked your post`);
  }
  refreshFeeds(post.user_id);
  res.json({ ok: true });
});

app.get('/api/posts/:id/comments', auth, (req, res) => {
  const post = getVisiblePost(req, res); if (!post) return;
  res.json(db.prepare(`SELECT c.*, u.display_name FROM comments c JOIN users u ON u.id=c.user_id
    WHERE post_id=? ORDER BY c.id`).all(post.id));
});

app.post('/api/posts/:id/comments', auth, (req, res) => {
  const post = getVisiblePost(req, res); if (!post) return;
  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Comment is empty' });
  db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?,?,?)').run(post.id, req.userId, content);
  if (post.user_id !== req.userId) notify(post.user_id, `${nameOf(req.userId)} commented on your post`);
  refreshFeeds(post.user_id);
  res.json({ ok: true });
});

// Tell the author and their friends (and the actor) to reload their feed.
function refreshFeeds(authorId) {
  [authorId, ...friendIds(authorId)].forEach((id) => sendTo(id, { type: 'refresh_feed' }));
}

// ---------- 7. Notifications ----------
app.get('/api/notifications', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(req.userId));
});
app.post('/api/notifications/read', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.userId);
  res.json({ ok: true });
});

// ---------- 8. WebSockets (real-time updates) ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const online = new Map(); // userId -> Set of open sockets (a user can have many tabs)

wss.on('connection', (socket, req) => {
  // The browser connects to ws://host/?token=... so we can identify the user.
  let userId;
  try {
    const token = new URL(req.url, 'http://localhost').searchParams.get('token');
    userId = jwt.verify(token, SECRET).id;
  } catch { return socket.close(); }
  if (!online.has(userId)) online.set(userId, new Set());
  online.get(userId).add(socket);
  socket.on('close', () => online.get(userId).delete(socket));
});

// Send a JSON event to every open tab of one user.
function sendTo(userId, event) {
  (online.get(userId) || []).forEach((s) => s.readyState === 1 && s.send(JSON.stringify(event)));
}

server.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));

// ---------- 9. Frontend ----------
const PAGE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Neighbourly</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <!-- Login / register screen -->
  <section id="auth" class="card narrow">
    <h1>Neighbourly</h1>
    <p class="muted">Share moments with the people you know.</p>
    <input id="a-user" placeholder="Username" autocomplete="username">
    <input id="a-name" placeholder="Display name (new accounts only)">
    <input id="a-pass" type="password" placeholder="Password (6+ characters)" autocomplete="current-password">
    <div class="row">
      <button id="btn-login">Log in</button>
      <button id="btn-register" class="ghost">Create account</button>
    </div>
    <p id="a-error" class="error"></p>
  </section>

  <!-- Main app (shown after login) -->
  <div id="app" hidden>
    <nav>
      <strong>Neighbourly</strong>
      <button data-nav="feed">Feed</button>
      <button data-nav="people">People</button>
      <button data-nav="notifications">Notifications <span id="badge" hidden>0</span></button>
      <button data-nav="profile">My profile</button>
      <button id="btn-logout" class="ghost">Log out</button>
    </nav>
    <main id="main"></main>
  </div>
  <div id="toast" hidden></div>
  <script src="app.js"></script>
</body>
</html>
`;

const PAGE_CSS = `/* style.css - colours live in variables so they are easy to change. */
:root { --ink:#1e2a2f; --paper:#f4f6f2; --card:#fff; --accent:#1f6f5c; --line:#dde3dc; --muted:#6b7a74; }
* { box-sizing: border-box; }
body { margin:0; font:16px/1.5 Georgia, 'Times New Roman', serif; color:var(--ink); background:var(--paper); }
button, input, textarea, select { font:inherit; }
input, textarea, select { width:100%; padding:.55rem .7rem; margin:.3rem 0; border:1px solid var(--line); border-radius:6px; background:#fff; }
button { padding:.5rem .9rem; border:0; border-radius:6px; background:var(--accent); color:#fff; cursor:pointer; }
button.ghost { background:transparent; color:var(--accent); border:1px solid var(--accent); }
button:focus-visible, input:focus-visible, textarea:focus-visible { outline:3px solid #8fd3bf; }
nav { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; padding:.7rem 1rem; background:var(--ink); color:#fff; }
nav strong { margin-right:auto; font-size:1.2rem; }
nav button { background:transparent; }
#badge { background:#e4572e; border-radius:10px; padding:0 .45rem; font-size:.8rem; }
main { max-width:640px; margin:1rem auto; padding:0 1rem; }
.card { background:var(--card); border:1px solid var(--line); border-radius:8px; padding:1rem; margin-bottom:1rem; }
.narrow { max-width:380px; margin:10vh auto; }
.row { display:flex; gap:.5rem; align-items:center; flex-wrap:wrap; }
.row > * { width:auto; }
.spread { justify-content:space-between; }
.muted { color:var(--muted); font-size:.9rem; }
.error { color:#b3261e; }
.avatar { width:42px; height:42px; border-radius:50%; object-fit:cover; background:var(--line); flex:none; }
.avatar.big { width:84px; height:84px; }
.name { font-weight:bold; cursor:pointer; background:none; color:var(--ink); padding:0; }
.media { max-width:100%; border-radius:6px; margin-top:.5rem; }
.post-text { white-space:pre-wrap; margin:.5rem 0; }
.comment { border-top:1px solid var(--line); padding:.4rem 0; font-size:.95rem; }
.unread { border-left:4px solid var(--accent); }
#toast { position:fixed; bottom:1rem; right:1rem; background:var(--ink); color:#fff; padding:.7rem 1rem; border-radius:6px; }
`;

// Everything inside browserCode() runs in the BROWSER, not on the server.
// (The server turns this function into text and sends it as /app.js.)
function browserCode() {
// app.js - the whole browser side: login, views, and the WebSocket connection.
// Views are drawn by setting innerHTML. ALWAYS pass user text through esc() to prevent XSS.

const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('token');
let me = null;          // the logged-in user
let socket = null;      // the WebSocket
let view = 'feed';      // which screen is showing: feed | people | notifications | profile
let profileId = null;   // which user's profile is showing

// Escape text so it can be placed safely inside HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const avatar = (u, big) => `<img class="avatar ${big ? 'big' : ''}" alt=""
  src="${u.avatar ? '/uploads/' + esc(u.avatar) : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}">`;

// Small wrapper around fetch(): adds the token, sends JSON, throws on errors.
async function api(url, { method = 'GET', json, form } = {}) {
  const opts = { method, headers: { Authorization: 'Bearer ' + token } };
  if (json) { opts.body = JSON.stringify(json); opts.headers['Content-Type'] = 'application/json'; opts.method = method === 'GET' ? 'POST' : method; }
  if (form) { opts.body = form; opts.method = method === 'GET' ? 'POST' : method; }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  setTimeout(() => ($('toast').hidden = true), 3500);
}
const run = (fn) => fn().catch((e) => toast(e.message)); // run an action, show errors as a toast

// ---------- Login / register ----------
async function authenticate(path) {
  try {
    const res = await fetch('/api/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: $('a-user').value.trim(), password: $('a-pass').value, display_name: $('a-name').value.trim() }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    token = data.token; localStorage.setItem('token', token);
    start();
  } catch (e) { $('a-error').textContent = e.message; }
}
$('btn-login').onclick = () => authenticate('login');
$('btn-register').onclick = () => authenticate('register');
$('btn-logout').onclick = () => { localStorage.removeItem('token'); location.reload(); };

// Runs after login: loads my profile, opens the WebSocket, shows the feed.
async function start() {
  try { me = await api('/api/me'); } catch { return; }
  $('auth').hidden = true; $('app').hidden = false;
  connectSocket(); updateBadge(); show('feed');
}

// ---------- WebSocket: live updates from the server ----------
function connectSocket() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${proto}://${location.host}/?token=${token}`);
  socket.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'notification') { toast(msg.text); updateBadge(); if (view === 'notifications') show('notifications'); }
    if (msg.type === 'refresh_feed' && (view === 'feed' || view === 'profile')) show(view, profileId, true);
    if (msg.type === 'friends_changed' && (view === 'people' || view === 'profile')) show(view, profileId, true);
  };
  socket.onclose = () => token && setTimeout(connectSocket, 3000); // reconnect if the connection drops
}

async function updateBadge() {
  const list = await api('/api/notifications');
  const unread = list.filter((n) => !n.is_read).length;
  $('badge').textContent = unread; $('badge').hidden = !unread;
}

// ---------- Navigation ----------
document.querySelectorAll('[data-nav]').forEach((b) => (b.onclick = () => show(b.dataset.nav, me.id)));

// quiet = true means "a live update; don't steal focus or wipe what the user is typing".
function show(name, id, quiet) {
  const typing = quiet && document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing) return;
  view = name; profileId = id || me.id;
  run(() => ({ feed: showFeed, people: showPeople, notifications: showNotifications, profile: showProfile }[name]()));
}

// ---------- Posts (used by the feed and by profiles) ----------
function postHtml(p) {
  const media = !p.media ? '' : p.media_type === 'video'
    ? `<video class="media" controls src="/uploads/${esc(p.media)}"></video>`
    : `<img class="media" alt="" src="/uploads/${esc(p.media)}">`;
  return `<article class="card" data-post="${p.id}">
    <div class="row">${avatar(p)}
      <div><button class="name" data-user="${p.user_id}">${esc(p.display_name)}</button>
      <div class="muted">${esc(p.created_at)} UTC · ${p.visibility === 'friends' ? 'Friends only' : 'Public'}</div></div>
    </div>
    <div class="post-text">${esc(p.content)}</div>${media}
    <div class="row">
      <button class="ghost" data-act="like">${p.liked ? '♥ Liked' : '♡ Like'} (${p.like_count})</button>
      <button class="ghost" data-act="comments">Comments (${p.comment_count})</button>
      ${p.user_id === me.id ? '<button class="ghost" data-act="delete">Delete</button>' : ''}
    </div>
    <div class="comments" hidden></div>
  </article>`;
}

async function loadComments(box, postId) {
  const list = await api(`/api/posts/${postId}/comments`);
  box.innerHTML = list.map((c) => `<div class="comment"><b>${esc(c.display_name)}</b> ${esc(c.content)}</div>`).join('') +
    `<div class="row"><input placeholder="Write a comment"><button data-act="send-comment">Post</button></div>`;
}

// One click handler for the whole page ("event delegation"): buttons use data-act / data-user attributes.
$('main').addEventListener('click', (e) => {
  const btn = e.target.closest('button'); if (!btn) return;
  const postEl = btn.closest('[data-post]');
  const act = btn.dataset.act;
  if (btn.dataset.user) return show('profile', Number(btn.dataset.user));
  if (act === 'like') run(async () => { await api(`/api/posts/${postEl.dataset.post}/like`, { method: 'POST', json: {} }); show(view, profileId); });
  if (act === 'delete') run(async () => { await api(`/api/posts/${postEl.dataset.post}`, { method: 'DELETE' }); show(view, profileId); });
  if (act === 'comments') {
    const box = postEl.querySelector('.comments'); box.hidden = !box.hidden;
    if (!box.hidden) run(() => loadComments(box, postEl.dataset.post));
  }
  if (act === 'send-comment') {
    const box = btn.closest('.comments'); const input = box.querySelector('input');
    run(async () => { await api(`/api/posts/${postEl.dataset.post}/comments`, { json: { content: input.value } }); await loadComments(box, postEl.dataset.post); });
  }
  // Friend actions
  const fid = btn.dataset.id;
  if (act === 'add') run(async () => { await api(`/api/friends/request/${fid}`, { method: 'POST', json: {} }); toast('Friend request sent'); show(view, profileId); });
  if (act === 'accept') run(async () => { await api(`/api/friends/accept/${fid}`, { method: 'POST', json: {} }); show(view, profileId); });
  if (act === 'remove') run(async () => { await api(`/api/friends/${fid}`, { method: 'DELETE' }); show(view, profileId); });
});

// ---------- Feed ----------
async function showFeed() {
  const posts = await api('/api/feed');
  $('main').innerHTML = `<div class="card">
      <textarea id="p-text" rows="3" placeholder="What's happening?"></textarea>
      <div class="row"><input id="p-file" type="file" accept="image/*,video/*">
        <select id="p-vis"><option value="public">Public</option><option value="friends">Friends only</option></select>
        <button id="p-send">Share</button></div></div>` +
    (posts.map(postHtml).join('') || '<p class="muted">No posts yet. Share something or add friends from People.</p>');
  $('p-send').onclick = () => run(async () => {
    const form = new FormData();
    form.append('content', $('p-text').value); form.append('visibility', $('p-vis').value);
    if ($('p-file').files[0]) form.append('media', $('p-file').files[0]);
    await api('/api/posts', { form }); show('feed');
  });
}

// ---------- People & friend requests ----------
async function showPeople() {
  const { friends, requests } = await api('/api/friends');
  const person = (u, buttons) => `<div class="row spread"><div class="row">${avatar(u)}
    <button class="name" data-user="${u.id}">${esc(u.display_name)}</button><span class="muted">@${esc(u.username)}</span></div><div>${buttons}</div></div>`;
  $('main').innerHTML = `<div class="card"><h3>Find people</h3>
      <input id="q" placeholder="Search by name or username"><div id="results"></div></div>
    <div class="card"><h3>Friend requests</h3>${requests.map((u) => person(u,
      `<button data-act="accept" data-id="${u.id}">Accept</button> <button class="ghost" data-act="remove" data-id="${u.id}">Decline</button>`)).join('') || '<p class="muted">No pending requests.</p>'}</div>
    <div class="card"><h3>Your friends</h3>${friends.map((u) => person(u,
      `<button class="ghost" data-act="remove" data-id="${u.id}">Unfriend</button>`)).join('') || '<p class="muted">No friends yet. Search above to find someone.</p>'}</div>`;
  $('q').oninput = () => run(async () => {
    const users = await api('/api/users?q=' + encodeURIComponent($('q').value));
    $('results').innerHTML = users.map((u) => person(u, `<button data-act="add" data-id="${u.id}">Add friend</button>`)).join('');
  });
}

// ---------- Notifications ----------
async function showNotifications() {
  const list = await api('/api/notifications');
  $('main').innerHTML = list.map((n) => `<div class="card ${n.is_read ? '' : 'unread'}">${esc(n.text)}
    <div class="muted">${esc(n.created_at)} UTC</div></div>`).join('') || '<p class="muted">Nothing yet.</p>';
  await api('/api/notifications/read', { method: 'POST', json: {} });
  updateBadge();
}

// ---------- Profile (and settings when it's your own) ----------
async function showProfile() {
  const u = await api('/api/users/' + profileId);
  const posts = u.restricted ? [] : await api(`/api/users/${profileId}/posts`);
  const rel = { friends: `<button class="ghost" data-act="remove" data-id="${u.id}">Unfriend</button>`,
    none: `<button data-act="add" data-id="${u.id}">Add friend</button>`,
    request_sent: '<span class="muted">Request sent</span>',
    request_received: `<button data-act="accept" data-id="${u.id}">Accept request</button>`, me: '' }[u.relationship];
  let html = `<div class="card"><div class="row">${avatar(u, true)}<div><h2 style="margin:0">${esc(u.display_name)}</h2>
    <div class="muted">@${esc(u.username)}</div><p>${esc(u.bio)}</p>${rel}</div></div></div>`;
  if (u.relationship === 'me') html += `<div class="card"><h3>Edit profile &amp; privacy</h3>
      <input id="s-name" value="${esc(u.display_name)}" placeholder="Display name">
      <textarea id="s-bio" rows="2" placeholder="Bio">${esc(u.bio)}</textarea>
      <select id="s-vis"><option value="public">Public profile - anyone can see my bio and public posts</option>
        <option value="friends" ${u.profile_visibility === 'friends' ? 'selected' : ''}>Private profile - only friends can see my bio and posts</option></select>
      <div class="row"><button id="s-save">Save changes</button>
        <input id="s-avatar" type="file" accept="image/*"><button id="s-avatar-btn" class="ghost">Upload photo</button></div></div>`;
  if (u.restricted) html += '<p class="muted">This profile is private. Send a friend request to see more.</p>';
  $('main').innerHTML = html + posts.map(postHtml).join('');
  if (u.relationship === 'me') {
    $('s-vis').value = u.profile_visibility;
    $('s-save').onclick = () => run(async () => {
      await api('/api/me', { method: 'PUT', json: { display_name: $('s-name').value, bio: $('s-bio').value, profile_visibility: $('s-vis').value } });
      me = await api('/api/me'); toast('Profile saved'); show('profile', me.id);
    });
    $('s-avatar-btn').onclick = () => run(async () => {
      const form = new FormData(); form.append('avatar', $('s-avatar').files[0]);
      await api('/api/me/avatar', { form }); show('profile', me.id);
    });
  }
}

if (token) start(); // already logged in from a previous visit

}