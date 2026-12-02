import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { config } from './config.js';
import { pool, migrateApp, waitForDb } from './db.js';
import { auth, migrateAuth, ensureAdmin } from './auth.js';
import { DEFAULTS, SETTING_KEYS } from './defaults.js';
import { calcPrice } from './pricing.js';
import { notifyBooking, mailEnabled } from './mail.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mod = (p) => path.join(root, 'node_modules', p);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // hinter Traefik / Dokploy

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

/* ---------- Auth (Better Auth) ---------- */
// Öffentliche Registrierung sperren: Admin-Accounts entstehen nur serverseitig.
app.all('/api/auth/sign-up/*splat', (req, res) => res.status(403).json({ error: 'Registrierung ist deaktiviert' }));
// Better Auth vor express.json() einhängen (siehe Better-Auth-Doku)
app.all('/api/auth/*splat', toNodeHandler(auth));

app.use(express.json({ limit: '200kb' }));

const requireAdmin = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return res.status(401).json({ error: 'Nicht angemeldet' });
    req.user = session.user;
    next();
  } catch (err) {
    next(err);
  }
};

/* ---------- Inhalte ---------- */
async function loadSettings() {
  const { rows } = await pool.query('SELECT key, value FROM site_settings');
  const s = { ...DEFAULTS };
  for (const r of rows) if (SETTING_KEYS.includes(r.key)) s[r.key] = r.value;
  return s;
}

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.get('/api/settings', async (req, res, next) => {
  try {
    const s = await loadSettings();
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ ...s, pricing: config.pricing });
  } catch (err) {
    next(err);
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Ungültige E-Mail-Adresse' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const key of SETTING_KEYS) {
        if (typeof body[key] !== 'string') continue;
        const value = body[key].slice(0, 50000);
        await client.query(
          `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2, now())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
          [key, key === 'email' ? email : ['impressum', 'datenschutz'].includes(key) && value.trim() === '' ? DEFAULTS[key] : value.trim()]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json(await loadSettings());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM site_settings');
    res.json(await loadSettings());
  } catch (err) {
    next(err);
  }
});

/* ---------- Buchungsanfragen ---------- */
const hits = new Map(); // einfache Bremse gegen Spam: max. 5 Anfragen pro IP in 10 Minuten
const limited = (ip) => {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
};

const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

app.post('/api/bookings', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (str(b.website)) return res.json({ ok: true }); // Honeypot-Feld: Bots füllen es aus
    if (limited(req.ip)) return res.status(429).json({ error: 'Zu viele Anfragen. Bitte später noch einmal versuchen.' });

    const kind = b.kind === 'firm' ? 'firm' : 'priv';
    const name = str(b.name), company = str(b.company), email = str(b.email), phone = str(b.phone, 60);
    const place = str(b.place), eventType = str(b.eventType, 80), message = str(b.message, 3000);
    const guests = Number.isInteger(b.guests) && b.guests > 0 && b.guests < 100000 ? b.guests : null;
    const start = Number(b.start), dur = Number(b.dur);
    const date = str(b.date, 10);

    const errors = [];
    if (!name) errors.push('Name fehlt');
    if (kind === 'firm' && !company) errors.push('Firma fehlt');
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.push('E-Mail ungültig');
    if (!place) errors.push('Veranstaltungsort fehlt');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('Datum ungültig');
    if (!Number.isInteger(start) || start < 0 || start > 47) errors.push('Startzeit ungültig');
    if (!Number.isInteger(dur) || dur < 4 || dur > 24) errors.push('Dauer ungültig');
    const today = new Date().toISOString().slice(0, 10);
    if (date && date <= today) errors.push('Datum muss in der Zukunft liegen');
    if (errors.length) return res.status(400).json({ error: errors.join(', ') });

    const p = calcPrice(start, dur);
    const { rows } = await pool.query(
      `INSERT INTO booking_requests
        (kind, name, company, email, phone, place, event_type, guests, message, event_date, start_time, hours, night_hours, net_total, gross_total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [kind, name, company || null, email, phone || null, place, eventType || null, guests, message || null,
       date, p.startTime, p.hours, p.nightHours, p.net, p.gross]
    );
    const id = rows[0].id;
    const dateLabel = new Date(date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
    const settings = await loadSettings();
    notifyBooking({ id, kind, name, company, email, phone, place, eventType, guests, message, dateLabel, ...p }, settings.email);
    res.status(201).json({ ok: true, id, mail: mailEnabled, ...p });
  } catch (err) {
    next(err);
  }
});

app.get('/api/admin/bookings', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, created_at, status, kind, name, company, email, phone, place, event_type, guests, message,
              to_char(event_date, 'YYYY-MM-DD') AS event_date, start_time, hours, night_hours, net_total, gross_total, admin_note
       FROM booking_requests ORDER BY (status = 'neu') DESC, event_date ASC, id DESC LIMIT 500`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

const STATUSES = ['neu', 'bestätigt', 'abgelehnt', 'erledigt'];
app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = str(req.body?.status, 20);
    const note = typeof req.body?.admin_note === 'string' ? req.body.admin_note.slice(0, 3000) : undefined;
    if (status && !STATUSES.includes(status)) return res.status(400).json({ error: 'Ungültiger Status' });
    const { rows } = await pool.query(
      `UPDATE booking_requests SET status = COALESCE($2, status), admin_note = COALESCE($3, admin_note)
       WHERE id = $1 RETURNING id, status, admin_note`,
      [id, status || null, note ?? null]
    );
    if (!rows.length) return res.status(404).json({ error: 'Nicht gefunden' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/admin/bookings/:id', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM booking_requests WHERE id = $1', [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get('/api/admin/me', requireAdmin, (req, res) => res.json({ email: req.user.email, name: req.user.name }));

/* ---------- Statische Dateien ---------- */
// Schriften und 3D-Bibliothek selbst ausliefern (keine Verbindung zu Google Fonts / CDNs)
app.use('/fonts/montserrat', express.static(mod('@fontsource/montserrat'), { maxAge: '30d', immutable: true }));
app.use('/fonts/hanken-grotesk', express.static(mod('@fontsource/hanken-grotesk'), { maxAge: '30d', immutable: true }));
app.get('/vendor/three.min.js', (req, res) => res.sendFile(mod('three/build/three.min.js'), { maxAge: '30d' }));
app.use('/demo', express.static(path.join(root, 'public/demo'), { maxAge: '7d' }));
app.use(express.static(path.join(root, 'public'), { extensions: ['html'], maxAge: 0 }));

app.use('/api', (req, res) => res.status(404).json({ error: 'Nicht gefunden' }));
app.use((req, res) => res.status(404).sendFile(path.join(root, 'public/index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Serverfehler' });
});

/* ---------- Start ---------- */
await waitForDb();
await migrateAuth();
await migrateApp();
await ensureAdmin();

const server = app.listen(config.port, () => {
  console.log(`zeroSecond läuft auf Port ${config.port} (${config.baseUrl}), E-Mail-Versand: ${mailEnabled ? 'an' : 'aus'}`);
});

const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
