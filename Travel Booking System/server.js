const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { DatabaseSync } = require('node:sqlite');
const { PK_CODES, INTL_CODES, HOTEL_CITIES, LOCATIONS } = require('./data');
const { searchFlights, searchHotels, resolveOffer, chargeCard } = require('./providers');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const db = new DatabaseSync(path.join(__dirname, 'travel.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const token = u => jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' });
const pub = u => ({ id: u.id, name: u.name, email: u.email });

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  try { req.user = jwt.verify(h.replace('Bearer ', ''), JWT_SECRET); next(); }
  catch { bad(res, 'Please log in to continue.', 401); }
}

// ---- Registration & login ----
app.post('/api/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || name.trim().length < 2) return bad(res, 'Enter your full name.');
  if (!/^\S+@\S+\.\S+$/.test(email || '')) return bad(res, 'Enter a valid email address.');
  if (!password || password.length < 8) return bad(res, 'Password needs at least 8 characters.');
  const e = email.toLowerCase();
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(e)) return bad(res, 'That email already has an account. Log in instead.', 409);
  const info = db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run(name.trim(), e, bcrypt.hashSync(password, 10));
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.json({ token: token(u), user: pub(u) });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase());
  if (!u || !bcrypt.compareSync(String(password || ''), u.password_hash)) return bad(res, 'Email or password is incorrect.', 401);
  res.json({ token: token(u), user: pub(u) });
});

app.get('/api/me', auth, (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  u ? res.json({ user: pub(u) }) : bad(res, 'Account not found.', 401);
});

// ---- Search (real-time data comes from providers.js) ----
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const today = () => new Date().toLocaleDateString('en-CA');
app.get('/api/locations', (req, res) => res.json(LOCATIONS));

app.get('/api/search/flights', (req, res) => {
  const { scope, from, to, date } = req.query;
  if (!isDate(date)) return bad(res, 'Choose a departure date.');
  if (date < today()) return bad(res, 'Departure date cannot be in the past.');
  if (!PK_CODES.has(from)) return bad(res, 'Choose a departure city.');
  if (scope === 'national') {
    if (!PK_CODES.has(to)) return bad(res, 'Choose a destination city.');
    if (to === from) return bad(res, 'Departure and destination cities must differ.');
  } else if (scope === 'international') {
    if (!INTL_CODES.has(to)) return bad(res, 'Choose a destination country and city.');
  } else return bad(res, 'Choose National or International.');
  res.json({ results: searchFlights(from, to, date) });
});

app.get('/api/search/hotels', (req, res) => {
  const { tier, city, checkin, checkout } = req.query;
  if (!['all', 'luxury', 'affordable'].includes(tier)) return bad(res, 'Choose a hotel category.');
  if (!HOTEL_CITIES.has(city)) return bad(res, 'Choose a destination.');
  if (!isDate(checkin) || !isDate(checkout) || checkout <= checkin) return bad(res, 'Check-out must be after check-in.');
  if (checkin < today()) return bad(res, 'Check-in date cannot be in the past.');
  res.json({ results: searchHotels(tier, city, checkin, checkout) });
});

// ---- Reservation + payment ----
app.post('/api/bookings', auth, (req, res) => {
  const { offerId, guests = 1, card } = req.body || {};
  const offer = resolveOffer(offerId);                       // price re-derived server-side
  if (!offer) return bad(res, 'That offer is no longer available.', 404);
  const g = Math.min(Math.max(parseInt(guests, 10) || 1, 1), 9);
  const total = offer.type === 'flight' ? offer.priceCents * g : offer.priceCents * Math.ceil(g / 2);
  const pay = chargeCard({ ...card, amountCents: total });
  if (!pay.ok) return bad(res, pay.error, 402);

  const ref = 'TB-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  db.exec('BEGIN');
  try {
    const b = db.prepare(`INSERT INTO bookings (reference,user_id,type,offer_id,summary,travel_date,guests,total_cents,currency)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(ref, req.user.id, offer.type, offer.id, JSON.stringify(offer),
      offer.type === 'flight' ? offer.date : offer.checkin, g, total, 'PKR');
    db.prepare('INSERT INTO payments (booking_id,provider_ref,amount_cents,card_last4,status) VALUES (?,?,?,?,?)')
      .run(b.lastInsertRowid, pay.providerRef, total, pay.last4, 'succeeded');
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  res.json({ reference: ref, totalCents: total });
});

app.get('/api/bookings', auth, (req, res) => {
  const rows = db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY id DESC').all(req.user.id)
    .map(b => ({ ...b, summary: JSON.parse(b.summary) }));
  res.json({ bookings: rows });
});

app.post('/api/bookings/:id/cancel', auth, (req, res) => {
  const r = db.prepare("UPDATE bookings SET status='cancelled' WHERE id=? AND user_id=? AND status='confirmed'")
    .run(req.params.id, req.user.id);
  r.changes ? res.json({ ok: true }) : bad(res, 'Booking not found or already cancelled.', 404);
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Travel booking running at http://localhost:${port}`));
