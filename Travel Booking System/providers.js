// Stand-ins for external APIs. Swap these for real calls (Amadeus, Stripe...) keeping the same shapes.
// Offers are generated deterministically from their id, so the server can re-derive the true
// price at booking time and never trusts a client price.
const { AIRPORTS, PK_CODES } = require('./data');

function rng(seedStr) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
}
const PKR_PER_USD = 280;                                  // change to update all prices
const toPaisa = usd => Math.round(usd * PKR_PER_USD / 100) * 100 * 100;   // nearest Rs 100, in paisa
const pick = (r, a) => a[Math.floor(r() * a.length)];
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function distKm(a, b) {
  const t = x => x * Math.PI / 180, dLat = t(b.lat - a.lat), dLon = t(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// ---------- Flights ----------
const AIRLINES = [['Skyline Air', 'SK'], ['Meridian', 'MR'], ['Northwind', 'NW'], ['Aurora Jet', 'AJ'], ['Pacifica', 'PC'], ['Falcon Airways', 'FA']];

function flightOffer(from, to, date, i) {
  const A = AIRPORTS[from], B = AIRPORTS[to];
  if (!A || !B || from === to) return null;
  const id = `F|${from}|${to}|${date}|${i}`, r = rng(id);
  const d = distKm(A, B), national = PK_CODES.has(from) && PK_CODES.has(to);
  const stops = d > 2500 && r() < 0.4 ? 1 : 0;
  const cruise = d < 800 ? 600 : 830;                                   // km/h average
  const air = Math.round(d * (stops ? 1.12 : 1) / cruise * 60 + 35);    // + taxi/climb
  const layover = stops ? 70 + Math.floor(r() * 110) : 0;
  const dur = air + layover;
  const depMin = (5 + Math.floor(r() * 17)) * 60 + Math.floor(r() * 4) * 15;   // local departure
  const arrTotal = depMin + dur + Math.round((B.tz - A.tz) * 60);               // local arrival
  const [airline, code] = pick(r, AIRLINES);
  return {
    id, type: 'flight', scope: national ? 'national' : 'international',
    airline, flightNo: code + (100 + Math.floor(r() * 900)),
    from, to, fromCity: A.city, toCity: B.city, date,
    departs: hhmm(depMin), arrives: hhmm(((arrTotal % 1440) + 1440) % 1440),
    dayShift: Math.floor(arrTotal / 1440), durationMin: dur, stops,
    currency: 'PKR',
    priceCents: toPaisa((20 + d * (national ? 0.09 : 0.075)) * (0.85 + r() * 0.5) * (stops ? 0.88 : 1)),
  };
}
const searchFlights = (from, to, date) => Array.from({ length: 8 }, (_, i) => flightOffer(from, to, date, i))
  .sort((a, b) => a.priceCents - b.priceCents);

// ---------- Hotels ----------
const TIERS = {
  luxury: {
    pre: ['Royal', 'Grand', 'Imperial', 'Regency', 'Majestic', 'Orchid', 'Emerald', 'Crown'],
    type: ['Palace Hotel', 'Resort & Spa', 'Towers', 'Grand Hotel', 'Suites'],
    stars: [5, 5, 4], price: [190, 620], rating: [8.6, 9.8],
    amen: ['Pool', 'Spa', 'Fine dining', 'Airport transfer', 'Gym', 'Free breakfast', 'Concierge', 'City view'],
  },
  affordable: {
    pre: ['City', 'Comfort', 'Green', "Traveler's", 'Sunrise', 'Budget', 'Garden', 'Central'],
    type: ['Inn', 'Lodge', 'Guest House', 'Stay', 'Rooms'],
    stars: [2, 3, 3], price: [22, 85], rating: [7.2, 8.8],
    amen: ['Free Wi-Fi', 'Air conditioning', 'Breakfast available', '24-hour reception', 'Parking', 'Family rooms'],
  },
};
const AREAS = {
  Karachi: ['Clifton', 'DHA', 'Saddar', 'Shahrah-e-Faisal', 'Gulshan-e-Iqbal', 'Bahadurabad', 'PECHS', 'Korangi'],
  Lahore: ['Gulberg', 'Mall Road', 'Model Town', 'DHA', 'Johar Town', 'Liberty', 'Cantt', 'Allama Iqbal Town'],
  Islamabad: ['F-7', 'Blue Area', 'F-6', 'E-11', 'Bahria Town', 'F-10', 'G-8', 'Diplomatic Enclave'],
  Peshawar: ['University Town', 'Saddar', 'Hayatabad', 'Cantt', 'Gulbahar', 'Ring Road', 'Board Bazaar', 'Phase 4'],
  Quetta: ['Jinnah Road', 'Zarghoon Road', 'Satellite Town', 'Cantt', 'Airport Road', 'Brewery Road', 'Hali Road', 'Sariab Road'],
  Multan: ['Cantt', 'Gulgasht', 'Bosan Road', 'Nawan Shehr', 'Shah Rukn-e-Alam', 'Abdali Road', 'Chungi No. 9', 'Vehari Road'],
  Faisalabad: ['D Ground', 'Susan Road', 'Kohinoor', 'Jaranwala Road', 'Peoples Colony', 'Canal Road', 'Madina Town', 'Satiana Road'],
  Sialkot: ['Cantt', 'Paris Road', 'Defence Road', 'Kashmir Road', 'Airport Road', 'Allama Iqbal Road', 'Sambrial', 'Daska Road'],
  Skardu: ['Main Bazaar', 'Satpara Road', 'Shigar Road', 'Kharmang Road', 'Upper Kachura', 'Airport Road', 'Hussainabad', 'Gamba'],
  Gilgit: ['Jutial', 'Airport Road', 'Kashrote', 'Konodas', 'Main Bazaar', 'Danyore', 'Sakwar', 'Majini Mohalla'],
  Chitral: ['Main Bazaar', 'Airport Road', 'Shahi Qila Road', 'Garam Chashma Road', 'Danin', 'Booni Road', 'Ayun Road', 'Kalash Road'],
  Gwadar: ['Marine Drive', 'Port Road', 'Sur Bandar', 'Ghar Road', 'New Town', 'Pishukan', 'Jiwani Road', 'Airport Road'],
};
function hotelOffer(tier, city, checkin, checkout, i) {
  const T = TIERS[tier]; if (!T) return null;
  const id = `H|${tier}|${city}|${checkin}|${checkout}|${i}`, r = rng(`${tier}|${city}`), q = rng(id);
  const off = Math.floor(r() * 50), base = city.split(' (')[0];
  const area = AREAS[base] ? AREAS[base][i % AREAS[base].length] : '';
  const nights = Math.max(1, Math.round((new Date(checkout) - new Date(checkin)) / 864e5));
  const local = [...PK_CODES].some(c => AIRPORTS[c].city === city) ? 0.6 : 1;      // Pakistan is cheaper
  const perNight = toPaisa((T.price[0] + q() * (T.price[1] - T.price[0])) * local);
  const amen = [...T.amen].sort(() => q() - 0.5).slice(0, 4);
  return {
    id, type: 'hotel', currency: 'PKR', tier, city, checkin, checkout, nights,
    area, name: `${T.pre[(off + i) % T.pre.length]} ${area || base} ${T.type[(off + i * 2) % T.type.length]}`,
    stars: pick(q, T.stars), rating: (T.rating[0] + q() * (T.rating[1] - T.rating[0])).toFixed(1),
    amenities: amen, perNightCents: perNight, priceCents: perNight * nights,
  };
}
const byTier = (tier, city, ci, co, n) => Array.from({ length: n }, (_, i) => hotelOffer(tier, city, ci, co, i))
  .sort((a, b) => a.priceCents - b.priceCents);
const searchHotels = (tier, city, ci, co) => tier === 'all'
  ? [...byTier('luxury', city, ci, co, 6), ...byTier('affordable', city, ci, co, 6)]
  : byTier(tier, city, ci, co, 8);

function resolveOffer(id) {
  const p = String(id).split('|');
  if (p[0] === 'F' && p.length === 5) return flightOffer(p[1], p[2], p[3], +p[4]);
  if (p[0] === 'H' && p.length === 6) return hotelOffer(p[1], p[2], p[3], p[4], +p[5]);
  return null;
}

// ---------- Payment (mock gateway; replace with Stripe in production) ----------
const luhn = n => { let s = 0, d = false;
  for (let i = n.length - 1; i >= 0; i--) { let x = +n[i]; if (d && (x *= 2) > 9) x -= 9; s += x; d = !d; }
  return s % 10 === 0; };
function chargeCard({ number, expiry, cvc, amountCents }) {
  const n = String(number || '').replace(/\s+/g, '');
  if (!/^\d{13,19}$/.test(n) || !luhn(n)) return { ok: false, error: 'Card number is not valid.' };
  const m = /^(\d{2})\/(\d{2})$/.exec(expiry || '');
  if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1], 1) < new Date())
    return { ok: false, error: 'Card has expired or the date is not valid (use MM/YY).' };
  if (!/^\d{3,4}$/.test(cvc || '')) return { ok: false, error: 'Security code must be 3 or 4 digits.' };
  if (n.endsWith('0002')) return { ok: false, error: 'Card was declined by the bank.' };
  return { ok: true, providerRef: 'ch_' + Math.random().toString(36).slice(2, 12), last4: n.slice(-4), amountCents };
}
module.exports = { searchFlights, searchHotels, resolveOffer, chargeCard };
