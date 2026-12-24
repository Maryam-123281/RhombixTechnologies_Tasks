const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const money = (c, cur = 'PKR') => new Intl.NumberFormat(cur === 'PKR' ? 'en-PK' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: cur === 'PKR' ? 0 : 2 }).format(c / 100);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
let user = null, mode = 'flights', scope = 'national', tier = 'all', LOC = null, current = null, authMode = 'login';
let tok = ''; try { tok = localStorage.getItem('wf_token') || ''; } catch {}

async function api(path, opts = {}) {
  const r = await fetch('/api' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(tok && { Authorization: 'Bearer ' + tok }) },
    body: opts.body && JSON.stringify(opts.body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: r.status });
  return data;
}
const setToken = t => { tok = t || ''; try { t ? localStorage.setItem('wf_token', t) : localStorage.removeItem('wf_token'); } catch {} };

function renderAuth() {
  $('#loginBtn').hidden = $('#signupBtn').hidden = !!user;
  $('#logoutBtn').hidden = $('#hello').hidden = $('#navTrips').hidden = !user;
  if (user) $('#hello').textContent = 'Hi, ' + user.name.split(' ')[0];
}
const iso = d => d.toISOString().slice(0, 10);
async function boot() {
  if (tok) { try { user = (await api('/me')).user; } catch { setToken(''); } }
  renderAuth(); route();
  const day = n => iso(new Date(Date.now() + n * 864e5));
  $$('input[type=date]').forEach(i => { i.min = iso(new Date()); });
  $('[name=date]').value = $('[name=checkin]').value = day(14);
  $('[name=checkout]').value = day(17);
  try { LOC = await api('/locations'); fillLocations(); } catch { $('#searchMsg').textContent = 'Could not load cities. Is the server running?'; }
}

// ---- Locations: Pakistan cities, all countries, hotel destinations ----
function fillLocations() {
  $('#fromSel').innerHTML = LOC.pakistan.map(c => opt(c.code, `${c.city} (${c.code})`)).join('');
  $('#hotelSel').innerHTML = `<optgroup label="Pakistan">${LOC.pakistan.map(c => opt(c.city, c.city)).join('')}</optgroup>` +
    LOC.countries.map(c => `<optgroup label="${esc(c.country)}">${c.airports.map(a => opt(a.city, a.city)).join('')}</optgroup>`).join('');
  setScope('national');
}
function fillCities() {
  const c = LOC.countries.find(x => x.country === $('#toSel').value);
  $('#toCitySel').innerHTML = c ? c.airports.map(a => opt(a.code, `${a.city} (${a.code})`)).join('') : '';
}
function setScope(s) {
  scope = s;
  $$('[data-scope]').forEach(b => b.closest('.seg') && b.setAttribute('aria-pressed', b.dataset.scope === s));
  $('#cityRow').hidden = s !== 'international';
  $('#toLabel').textContent = s === 'national' ? 'To' : 'Country';
  if (s === 'national') {
    $('#toSel').innerHTML = LOC.pakistan.map(c => opt(c.code, `${c.city} (${c.code})`)).join('');
    $('#toSel').selectedIndex = $('#fromSel').selectedIndex === 1 ? 0 : 1;
  } else {
    $('#toSel').innerHTML = LOC.countries.map(c => opt(c.country, c.country)).join('');
    $('#toSel').value = 'United Arab Emirates'; fillCities();
  }
  $('#results').innerHTML = ''; $('#searchMsg').textContent = '';
}
$('#toSel').onchange = () => { if (scope === 'international') fillCities(); };
$$('.seg [data-scope]').forEach(b => b.onclick = () => LOC && setScope(b.dataset.scope));
$$('.seg [data-tier]').forEach(b => b.onclick = () => {
  tier = b.dataset.tier; $$('.seg [data-tier]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#results').innerHTML = ''; $('#searchMsg').textContent = '';
});

// ---- Routing between Search and My trips ----
function route() {
  const trips = location.hash === '#trips' && user;
  $('#viewSearch').hidden = !!trips; $('#viewTrips').hidden = !trips;
  if (trips) loadTrips();
}
addEventListener('hashchange', route);

// ---- Search ----
$$('.tabs button').forEach(b => b.onclick = () => {
  mode = b.dataset.mode;
  $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  $('#fFlights').hidden = mode !== 'flights'; $('#fHotels').hidden = mode !== 'hotels';
  $('#results').innerHTML = ''; $('#searchMsg').textContent = '';
});
const label = sel => sel.options[sel.selectedIndex]?.text || '';
$('#searchForm').onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const q = mode === 'flights'
    ? new URLSearchParams({ scope, from: f.from, to: scope === 'national' ? f.to : f.toCity, date: f.date })
    : new URLSearchParams({ tier, city: f.city, checkin: f.checkin, checkout: f.checkout });
  const head = (title, sub) => `<div class="resHead">${title} <span>${esc(sub)}</span></div>`;
  $('#searchMsg').textContent = ''; $('#results').innerHTML = '<p class="empty">Searching…</p>';
  try {
    const { results } = await api(`/search/${mode}?${q}`);
    let html;
    if (mode === 'flights') {
      const to = scope === 'national' ? label($('#toSel')) : label($('#toCitySel')) + ', ' + $('#toSel').value;
      html = head(scope === 'national' ? 'National flights' : 'International flights', `${label($('#fromSel'))} to ${to}`) + results.map(offerCard).join('');
    } else {
      const sec = t => { const list = results.filter(o => o.tier === t);
        return head(t === 'luxury' ? 'Luxury hotels' : 'Affordable hotels', `in ${f.city} · ${list.length} available`) + list.map(offerCard).join(''); };
      html = (tier === 'all' ? sec('luxury') + sec('affordable') : sec(tier));
    }
    $('#results').innerHTML = html;
    $$('[data-book]').forEach(b => b.onclick = () => startBooking(results.find(o => o.id === b.dataset.book)));
  } catch (err) { $('#results').innerHTML = ''; $('#searchMsg').textContent = err.message; }
};
const t12 = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const dur = m => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
function offerCard(o) {
  let body, sub, initial;
  if (o.type === 'flight') {
    initial = o.airline[0];
    const day = o.dayShift ? `<sup class="plus">${o.dayShift > 0 ? '+' : ''}${o.dayShift} day</sup>` : '';
    body = `<div><div class="route"><span>${t12(o.departs)} ${esc(o.from)}</span><i></i><span>${esc(o.to)} ${t12(o.arrives)}${day}</span></div>
      <div class="meta">${esc(o.fromCity)} to ${esc(o.toCity)} · ${esc(o.airline)} ${esc(o.flightNo)} · ${dur(o.durationMin)} · ${o.stops ? '1 stop' : 'Nonstop'}</div>
      <div class="meta tiny">Times shown are local to each airport.</div></div>`;
    sub = 'per traveler';
  } else {
    initial = o.name[0];
    body = `<div><h3>${esc(o.name)} <span class="tag ${o.tier === 'luxury' ? 'lux' : ''}">${o.tier === 'luxury' ? 'Luxury' : 'Affordable'}</span></h3>
      <div class="meta">${o.area ? esc(o.area) + ', ' : ''}${esc(o.city)} · ${'★'.repeat(o.stars)} · rated ${esc(o.rating)} · ${o.nights} night${o.nights > 1 ? 's' : ''}</div>
      <div class="amen">${o.amenities.map(a => `<span>${esc(a)}</span>`).join('')}</div></div>`;
    sub = `${money(o.perNightCents)} per night`;
  }
  return `<article class="offer"><div class="lead"><span class="logo">${esc(initial)}</span>${body}</div><div class="price"><b>${money(o.priceCents)}</b><span class="meta">${sub}</span>
    <button class="solid" data-book="${esc(o.id)}">Book</button></div></article>`;
}

// Popular route shortcuts
$$('.chip').forEach(c => c.onclick = () => {
  if (!LOC) return;
  $('[data-mode=flights]').click(); setScope(c.dataset.scope);
  $('#fromSel').value = c.dataset.from;
  if (c.dataset.scope === 'national') $('#toSel').value = c.dataset.to;
  else { $('#toSel').value = c.dataset.country; fillCities(); $('#toCitySel').value = c.dataset.to; }
  $('#searchForm').requestSubmit(); scrollTo({ top: 0, behavior: 'smooth' });
});

// ---- Booking + payment ----
function startBooking(o) {
  if (!user) { openAuth('login', 'Log in to book this trip.'); return; }
  current = o; $('#payMsg').textContent = '';
  $('#payFor').textContent = o.type === 'flight'
    ? `${o.fromCity} to ${o.toCity} on ${o.date}, ${money(o.priceCents)} per traveler`
    : `${o.name}, ${o.nights} night${o.nights > 1 ? 's' : ''}, ${money(o.priceCents)} per room`;
  $('#payDlg').showModal();
}
$('#payForm').onsubmit = async e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
  $('#payBtn').disabled = true; $('#payMsg').textContent = '';
  try {
    const r = await api('/bookings', { method: 'POST', body: { offerId: current.id, guests: f.guests, card: { number: f.number, expiry: f.expiry, cvc: f.cvc } } });
    e.target.reset(); $('#payDlg').close(); $('#doneRef').textContent = r.reference; $('#doneDlg').showModal();
  } catch (err) { $('#payMsg').textContent = err.message; if (err.status === 401) { $('#payDlg').close(); user = null; setToken(''); renderAuth(); } }
  finally { $('#payBtn').disabled = false; }
};
$('#doneBtn').addEventListener('click', () => { location.hash = '#trips'; route(); });

async function loadTrips() {
  const box = $('#trips'); box.innerHTML = '<p class="empty">Loading…</p>';
  try {
    const { bookings } = await api('/bookings');
    box.innerHTML = bookings.length ? bookings.map(b => {
      const s = b.summary, fl = s.type === 'flight';
      const title = fl ? `${s.fromCity || s.from} to ${s.toCity || s.to}` : s.name;
      const sub = fl ? `${s.airline} ${s.flightNo || ''} · departs ${t12(s.departs)} · arrives ${t12(s.arrives)}${s.dayShift ? ` (${s.dayShift > 0 ? '+' : ''}${s.dayShift} day)` : ''}`
        : `${s.area ? s.area + ', ' : ''}${s.city} · ${s.tier === 'luxury' ? 'Luxury' : 'Affordable'} · ${s.checkin} to ${s.checkout}`;
      return `<article class="offer"><div><h3>${esc(title)} <span class="tag ${b.status}">${b.status}</span></h3>
        <div class="meta">${esc(b.reference)} · ${esc(b.travel_date)} · ${esc(sub)} · ${b.guests} traveler${b.guests > 1 ? 's' : ''}</div></div>
        <div class="price"><b>${money(b.total_cents, b.currency)}</b>${b.status === 'confirmed' ? `<button class="ghost" data-cancel="${b.id}">Cancel booking</button>` : ''}</div></article>`;
    }).join('') : '<p class="empty">No trips yet. Search for a flight or hotel to get started.</p>';
    box.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
      if (!confirm('Cancel this booking?')) return;
      try { await api(`/bookings/${b.dataset.cancel}/cancel`, { method: 'POST' }); loadTrips(); } catch (err) { alert(err.message); }
    });
  } catch (err) { box.innerHTML = `<p class="msg">${esc(err.message)}</p>`; }
}

// ---- Auth dialog ----
function openAuth(m, note = '') {
  authMode = m; const reg = m === 'register';
  $('#authTitle').textContent = reg ? 'Create your account' : 'Log in';
  $('#authSubmit').textContent = reg ? 'Sign up' : 'Log in';
  $('#nameRow').hidden = !reg;
  $('#swapText').textContent = reg ? 'Already have an account?' : 'New here?';
  $('#swapLink').textContent = reg ? 'Log in' : 'Create an account';
  $('#authMsg').textContent = note; $('#authMsg').style.color = note ? 'var(--ink)' : '';
  $('#authDlg').showModal();
}
$('#loginBtn').onclick = () => openAuth('login');
$('#signupBtn').onclick = () => openAuth('register');
$('#swapLink').onclick = e => { e.preventDefault(); openAuth(authMode === 'login' ? 'register' : 'login'); };
$('#authForm').onsubmit = async e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
  try {
    const r = await api(authMode === 'register' ? '/register' : '/login', { method: 'POST', body: f });
    setToken(r.token); user = r.user; renderAuth(); e.target.reset(); $('#authDlg').close();
  } catch (err) { $('#authMsg').style.color = ''; $('#authMsg').textContent = err.message; }
};
$('#logoutBtn').onclick = () => { setToken(''); user = null; renderAuth(); location.hash = '#search'; route(); };
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
boot();
