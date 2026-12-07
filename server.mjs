// Serves the website, the AI chat and the booking system together: npm start, then http://127.0.0.1:8080
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const root = fileURLToPath(new URL('.', import.meta.url));
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));
const chat = await import('./api/chat.mjs'), booking = await import('./api/booking.mjs'); // after .env, so they see the keys
const ROUTES = {
  'GET /api/chat': chat.GET, 'POST /api/chat': chat.POST, 'GET /api/booking': booking.GET, 'POST /api/booking': booking.POST,
  'POST /api/booking/verify': booking.verify, 'POST /api/booking/webhook': booking.webhook, 'GET /admin': booking.admin, 'POST /admin': booking.admin,
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const PUBLIC = /^\/(?:[\w-]+\.html|treatments\/[\w.-]+\.html|assets\/[\w./-]+)$/; // only the site itself: never .env, data/, api/ or node_modules/

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
    const run = ROUTES[req.method + ' ' + url.pathname];
    if (run) {
      const headers = new Headers(); for (const k of ['origin', 'host', 'content-type', 'authorization', 'x-razorpay-signature']) if (req.headers[k]) headers.set(k, req.headers[k]);
      // behind your own proxy (nginx, for example) set TRUST_PROXY=1 to read the visitor's address from it
      headers.set('x-real-ip', (process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress || '');
      let body; if (req.method === 'POST') { const parts = []; let size = 0; for await (const c of req) { if ((size += c.length) > 80_000) return res.writeHead(413).end(); parts.push(c); } body = Buffer.concat(parts); }
      const stop = new AbortController(); res.on('close', () => stop.abort());
      const r = await run(new Request(url, { method: req.method, headers, body, signal: stop.signal }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return r.body ? await pipeline(Readable.fromWeb(r.body), res) : res.end();
    }
    const path = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)), file = join(root, path);
    if (!PUBLIC.test(path) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    await pipeline(createReadStream(file), res);
  } catch (e) { if (!res.headersSent) res.writeHead(e instanceof URIError ? 400 : 500); res.end(); }
}).listen(Number(process.env.PORT) || 8080, process.env.HOST || '127.0.0.1', function () { console.log('Website running at http://' + this.address().address + ':' + this.address().port); });
