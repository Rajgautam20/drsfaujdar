// Appointments and online payment (Razorpay). Bookings are kept in data/bookings.db on this server.
import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomInt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import '../assets/clinic.js';

const C = globalThis.CLINIC, HOLD = 15 * 60e3; // a slot waits this long for an online payment
const RZP = process.env.RAZORPAY_API || 'https://api.razorpay.com/v1', KEY = process.env.RAZORPAY_KEY_ID, SECRET = process.env.RAZORPAY_KEY_SECRET, HOOK = process.env.RAZORPAY_WEBHOOK_SECRET;
const online = Boolean(KEY && SECRET);
const dir = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)); mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(dir, 'bookings.db'));
// status: held (waiting for payment), confirmed, expired, cancelled, clash (paid after the slot was given away)
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS bookings(ref TEXT PRIMARY KEY, date TEXT NOT NULL, time TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, concern TEXT NOT NULL,
  status TEXT NOT NULL, pay TEXT NOT NULL, amount INTEGER NOT NULL, order_id TEXT UNIQUE, payment_id TEXT, paid INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS one_per_slot ON bookings(date,time) WHERE status IN ('held','confirmed');
CREATE TABLE IF NOT EXISTS holidays(date TEXT PRIMARY KEY);`);
const q = s => db.prepare(s);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const sweep = () => q(`UPDATE bookings SET status='expired' WHERE status='held' AND created<?`).run(Date.now() - HOLD);
const isHoliday = d => Boolean(q('SELECT 1 FROM holidays WHERE date=?').get(d));
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
const sign = (text, key) => createHmac('sha256', key).update(text).digest('hex');
const ourSite = r => { try { return new URL(r.headers.get('origin')).host === r.headers.get('host'); } catch { return false; } };
const view = b => ({ ref: b.ref, date: b.date, time: b.time, name: b.name, status: b.status, paid: Boolean(b.paid), amount: b.amount });

const tries = new Map();
function tooMany(key, max, ms) {
  const now = Date.now(); if (tries.size > 5000) tries.clear();
  const t = (tries.get(key) || []).filter(x => now - x < ms); t.push(now); tries.set(key, t); return t.length > max;
}
async function razorpay(path, body) {
  const r = await fetch(RZP + path, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(15_000), headers: { authorization: 'Basic ' + Buffer.from(KEY + ':' + SECRET).toString('base64'), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error('razorpay ' + r.status); return r.json();
}
// Marks a booking paid only after Razorpay itself says the full amount was captured
async function settle(orderId, paymentId) {
  const b = q('SELECT * FROM bookings WHERE order_id=?').get(orderId); if (!b) return null; if (b.paid) return b;
  let p = await razorpay('/payments/' + encodeURIComponent(paymentId));
  if (p.order_id !== orderId || p.amount !== b.amount * 100 || p.currency !== 'INR') return null;
  if (p.status === 'authorized') try { p = await razorpay(`/payments/${encodeURIComponent(paymentId)}/capture`, { amount: p.amount, currency: 'INR' }); } catch { p = await razorpay('/payments/' + encodeURIComponent(paymentId)); }
  if (p.status !== 'captured') return null;
  const cur = q('SELECT * FROM bookings WHERE order_id=?').get(orderId); if (cur.paid) return cur;
  const set = s => q('UPDATE bookings SET status=?,paid=1,payment_id=? WHERE order_id=?').run(s, paymentId, orderId);
  if (cur.status === 'cancelled') set('clash'); else try { set('confirmed'); } catch { set('clash'); }
  return q('SELECT * FROM bookings WHERE order_id=?').get(orderId);
}

/* /api/booking */
// Without a password nobody at the clinic could see the bookings, so none are taken; the page then sends a WhatsApp request instead
const off = () => process.env.ADMIN_PASSWORD ? null : json({ error: 'off' }, 503);
export async function GET(request) {
  if (off()) return off();
  const date = new URL(request.url).searchParams.get('date') || ''; if (!C.isDay(date)) return json({ error: 'bad_date' }, 400);
  sweep(); const closed = isHoliday(date);
  return json({ closed, online, taken: q(`SELECT time FROM bookings WHERE date=? AND status IN ('held','confirmed')`).all(date).map(r => r.time) });
}
export async function POST(request) {
  if (off()) return off();
  if (!ourSite(request)) return json({ error: 'forbidden' }, 403);
  let b; try { b = JSON.parse(await request.text()); } catch { return json({ error: 'bad_request' }, 400); }
  const clean = (v, n) => typeof v === 'string' ? v.replace(/[\p{C}]+/gu, ' ').trim().slice(0, n) : '';
  const name = clean(b?.name, 80), concern = clean(b?.concern, 200), phone = clean(b?.phone, 20).replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, '');
  if (!name || !concern || !/^[6-9]\d{9}$/.test(phone) || !['clinic', 'online'].includes(b.pay)) return json({ error: 'bad_request' }, 400);
  if (b.pay === 'online' && !online) return json({ error: 'no_online' }, 400);
  if (!C.slots(b.date).includes(b.time) || isHoliday(b.date)) return json({ error: 'taken' }, 409);
  if (tooMany('b' + request.headers.get('x-real-ip'), 20, 36e5)) return json({ error: 'busy' }, 429);
  sweep();
  if (q(`SELECT count(*) n FROM bookings WHERE phone=? AND status='confirmed' AND date>=?`).get(phone, C.now().date).n >= 3) return json({ error: 'limit' }, 429);

  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', ref = 'DF' + Array.from({ length: 8 }, () => abc[randomInt(abc.length)]).join('');
  // trying again, or changing to "pay at the clinic", frees the slot this patient was holding
  if (typeof b.release === 'string') q(`UPDATE bookings SET status='expired' WHERE ref=? AND phone=? AND status='held'`).run(b.release, phone);
  try { q('INSERT INTO bookings(ref,date,time,name,phone,concern,status,pay,amount,created) VALUES(?,?,?,?,?,?,?,?,?,?)').run(ref, b.date, b.time, name, phone, concern, b.pay === 'online' ? 'held' : 'confirmed', b.pay, C.fee, Date.now()); }
  catch { return json({ error: 'taken' }, 409); }
  if (b.pay === 'clinic') return json({ booking: view(q('SELECT * FROM bookings WHERE ref=?').get(ref)) });
  try {
    const order = await razorpay('/orders', { amount: C.fee * 100, currency: 'INR', receipt: ref });
    q('UPDATE bookings SET order_id=? WHERE ref=?').run(order.id, ref);
    return json({ ref, key: KEY, order: order.id, amount: C.fee * 100 });
  } catch (e) { console.error('booking:', e.message); q('DELETE FROM bookings WHERE ref=?').run(ref); return json({ error: 'payment_down' }, 502); }
}
/* /api/booking/verify: the browser reports a payment */
export async function verify(request) {
  if (!ourSite(request)) return json({ error: 'forbidden' }, 403);
  let b; try { b = JSON.parse(await request.text()); } catch { return json({ error: 'bad_request' }, 400); }
  if (!online || !b?.order || !b.payment || !same(sign(b.order + '|' + b.payment, SECRET), b.signature)) return json({ error: 'not_verified' }, 400);
  try { const r = await settle(b.order, b.payment); return r ? json({ booking: view(r) }) : json({ error: 'pending' }, 202); } catch (e) { console.error('verify:', e.message); return json({ error: 'pending' }, 202); }
}
/* /api/booking/webhook: Razorpay reports it too, in case the patient closed the page */
export async function webhook(request) {
  const raw = await request.text(); if (!online || !HOOK || !same(sign(raw, HOOK), request.headers.get('x-razorpay-signature'))) return json({ error: 'not_verified' }, 400);
  try { const p = JSON.parse(raw).payload?.payment?.entity; if (p?.order_id && ['authorized', 'captured'].includes(p.status)) await settle(p.order_id, p.id); return json({ ok: true }); } catch (e) { console.error('webhook:', e.message); return json({ error: 'retry' }, 500); }
}

/* /admin: the clinic's list. Needs ADMIN_PASSWORD in .env */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export async function admin(request) {
  const pass = process.env.ADMIN_PASSWORD; if (!pass) return new Response('Set ADMIN_PASSWORD in .env to open this page.', { status: 404 });
  const ip = request.headers.get('x-real-ip'), given = Buffer.from((request.headers.get('authorization') || '').replace(/^Basic /, ''), 'base64').toString().replace(/^[^:]*:/, '');
  if ((tries.get('a' + ip) || []).filter(t => Date.now() - t < 9e5).length >= 10) return new Response('Too many attempts. Try again in 15 minutes.', { status: 429 });
  if (!same(given, pass)) { if (given) tooMany('a' + ip, 10, 9e5); return new Response('Password needed', { status: 401, headers: { 'www-authenticate': 'Basic realm="Clinic bookings", charset="UTF-8"' } }); }
  if (request.method === 'POST') {
    if (!ourSite(request)) return new Response('', { status: 403 });
    const f = new URLSearchParams(await request.text()), d = f.get('date') || '';
    if (f.get('do') === 'cancel') q(`UPDATE bookings SET status='cancelled' WHERE ref=?`).run(f.get('ref') || '');
    if (f.get('do') === 'close' && /^\d{4}-\d\d-\d\d$/.test(d)) q('INSERT OR IGNORE INTO holidays VALUES(?)').run(d);
    if (f.get('do') === 'open') q('DELETE FROM holidays WHERE date=?').run(d);
    return new Response(null, { status: 303, headers: { location: '/admin' } });
  }
  sweep(); const today = C.now().date, rows = q(`SELECT * FROM bookings WHERE status='clash' OR date>=? AND (status IN ('confirmed','held') OR (status='cancelled' AND paid=1)) ORDER BY date,time`).all(today), days = Object.groupBy(rows, r => r.date), hol = q('SELECT date FROM holidays WHERE date>=? ORDER BY date').all(today);
  const state = r => r.status === 'clash' ? '<b class="bad">Paid, but the slot was gone. Call to rebook or refund</b>' : r.status === 'cancelled' ? '<b class="bad">Cancelled after payment. Refund in Razorpay</b>' : r.status === 'held' ? 'Waiting for payment' : r.paid ? `<b class="ok">Paid ₹${r.amount} online</b>` : `Pay ₹${r.amount} at clinic`;
  const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Clinic bookings</title><style>
body{font:16px/1.5 system-ui,sans-serif;background:#faf7f1;color:#16231f;max-width:960px;margin:0 auto;padding:24px 16px 60px}h1{font-size:1.6rem}h2{font-size:1.1rem;margin:32px 0 8px}
.r{display:grid;grid-template-columns:90px 1fr 1fr auto;gap:6px 18px;align-items:center;background:#fff;border:1px solid #e4dccd;border-radius:12px;padding:12px 16px;margin-bottom:8px}.r small{display:block;color:#55635d}.ok{color:#17684f}.bad{color:#a5281b}
button,input{font:inherit;min-height:44px;padding:6px 14px;border-radius:10px;border:1px solid #b9b3a4;background:#fff}button{cursor:pointer}form{display:inline-flex;gap:8px;flex-wrap:wrap}a{color:#0d3b32}@media(max-width:640px){.r{grid-template-columns:80px 1fr}}</style>
<h1>Clinic bookings</h1><form method="post"><input type="hidden" name="do" value="close"><input type="date" name="date" min="${today}" required aria-label="Date"><button>Close this day</button></form>
${hol.map(h => `<p>Closed: ${esc(C.day(h.date))} <form method="post"><input type="hidden" name="do" value="open"><input type="hidden" name="date" value="${h.date}"><button>Open again</button></form></p>`).join('')}
${Object.entries(days).map(([d, l]) => `<h2>${esc(C.day(d))}${d === today ? ' (today)' : ''}</h2>` + l.map(r => `<div class="r"><b>${C.time(r.time)}</b><div>${esc(r.name)}<small><a href="tel:+91${r.phone}">${r.phone}</a></small></div><div>${esc(r.concern)}<small>${state(r)} · ${r.ref}</small></div>${r.status === 'cancelled' ? '<i></i>' : `<form method="post" onsubmit="return confirm('Cancel this booking?')"><input type="hidden" name="do" value="cancel"><input type="hidden" name="ref" value="${r.ref}"><button>Cancel</button></form>`}</div>`).join('')).join('') || '<p>No upcoming bookings yet.</p>'}</html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}
