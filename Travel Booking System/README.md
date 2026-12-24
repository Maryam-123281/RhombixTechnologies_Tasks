# Wayfare – Travel Booking System

Stack: HTML/CSS/JavaScript front end, Node.js (v22.13+) + Express back end, built-in SQLite.

## Run
    npm install
    npm start          # http://localhost:3000
Set `JWT_SECRET` in production.

## Map to the task
| Requirement | Where |
|---|---|
| UI wireframes / layout | `public/index.html`, `public/style.css` (boarding-pass search layout) |
| Database schema | `schema.sql` (users, bookings, payments) |
| Backend logic | `server.js` (REST API) |
| Adaptive front end | `public/*` (responsive, light/dark) |
| Registration, login, auth | `/api/register`, `/api/login`, bcrypt + JWT |
| Search + reservation | `/api/search/*`, `/api/bookings` |
| External APIs | `providers.js` – replace the mock functions with Amadeus/Skyscanner etc. |
| Payments (optional) | `chargeCard` in `providers.js` – demo gateway; swap for Stripe |

Demo card: 4242 4242 4242 4242, any future expiry, any 3-digit code.
