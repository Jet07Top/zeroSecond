import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { pool, migrateApp, waitForDb, useMockDb, mockStore } from './db.js';
import { migrateAuth, ensureAdmin, getAdminSession, createAuthMiddleware } from './auth.js';
import { DEFAULTS, SETTING_KEYS } from './defaults.js';
import { calcPrice } from './pricing.js';
import { notifyBooking, mailEnabled } from './mail.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mod = (p) => path.join(root, 'node_modules', p);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // hinter Traefik / Dokploy

// www.<domain> → <domain> umleiten, damit Login-Cookies und Herkunftsprüfung immer zur selben Adresse passen
const base = new URL(config.baseUrl);
app.use((req, res, next) => {
  if (req.hostname === 'www.' + base.hostname) return res.redirect(301, base.origin + req.originalUrl);
  next();
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* ---------- Start / DB-Prüfung ---------- */
await waitForDb();
await migrateAuth();
await migrateApp();
await ensureAdmin();

/* ---------- Auth (Better Auth / Mock-Fallback) ---------- */
// Öffentliche Registrierung sperren: Admin-Accounts entstehen nur serverseitig.
app.all('/api/auth/sign-up/*splat', (req, res) => res.status(403).json({ error: 'Registrierung ist deaktiviert' }));
// Better Auth vor express.json() einhängen (siehe Better-Auth-Doku)
app.all('/api/auth/*splat', createAuthMiddleware());

app.use(express.json({ limit: '200kb' }));

const requireAdmin = async (req, res, next) => {
  try {
    const user = await getAdminSession(req);
    if (!user) return res.status(401).json({ error: 'Nicht angemeldet' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

/* ---------- Inhalte ---------- */
async function loadSettings() {
  const s = { ...DEFAULTS };
  if (useMockDb) {
    for (const [k, v] of mockStore.settings.entries()) {
      if (SETTING_KEYS.includes(k)) s[k] = v;
    }
    return s;
  }
  const { rows } = await pool.query('SELECT key, value FROM site_settings');
  for (const r of rows) if (SETTING_KEYS.includes(r.key)) s[r.key] = r.value;
  return s;
}

app.get('/api/health', async (req, res) => {
  if (useMockDb) {
    return res.json({ ok: true, mode: 'mock' });
  }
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

    if (useMockDb) {
      for (const key of SETTING_KEYS) {
        if (typeof body[key] !== 'string') continue;
        const value = body[key].slice(0, 50000);
        const resolved = key === 'email' ? email : ['impressum', 'datenschutz'].includes(key) && value.trim() === '' ? DEFAULTS[key] : value.trim();
        mockStore.settings.set(key, resolved);
      }
      return res.json(await loadSettings());
    }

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
    if (useMockDb) {
      mockStore.settings.clear();
    } else {
      await pool.query('DELETE FROM site_settings');
    }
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
    let id;
    if (useMockDb) {
      id = mockStore.nextBookingId++;
      mockStore.bookings.push({
        id,
        created_at: new Date().toISOString(),
        status: 'neu',
        kind,
        name,
        company: company || null,
        email,
        phone: phone || null,
        place,
        event_type: eventType || null,
        guests,
        message: message || null,
        event_date: date,
        start_time: p.startTime,
        hours: p.hours,
        night_hours: p.nightHours,
        net_total: p.net,
        gross_total: p.gross,
        admin_note: null,
      });
    } else {
      const { rows } = await pool.query(
        `INSERT INTO booking_requests
          (kind, name, company, email, phone, place, event_type, guests, message, event_date, start_time, hours, night_hours, net_total, gross_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [kind, name, company || null, email, phone || null, place, eventType || null, guests, message || null,
         date, p.startTime, p.hours, p.nightHours, p.net, p.gross]
      );
      id = rows[0].id;
    }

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
    if (useMockDb) {
      const rows = [...mockStore.bookings].sort((a, b) => {
        const aNew = a.status === 'neu' ? 1 : 0;
        const bNew = b.status === 'neu' ? 1 : 0;
        if (bNew !== aNew) return bNew - aNew;
        if (a.event_date !== b.event_date) return a.event_date < b.event_date ? -1 : 1;
        return b.id - a.id;
      });
      return res.json(rows.slice(0, 500));
    }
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
    if (useMockDb) {
      const item = mockStore.bookings.find((x) => x.id === id);
      if (!item) return res.status(404).json({ error: 'Nicht gefunden' });
      if (status) item.status = status;
      if (note !== undefined) item.admin_note = note;
      return res.json({ id: item.id, status: item.status, admin_note: item.admin_note });
    }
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
    const id = Number(req.params.id);
    if (useMockDb) {
      mockStore.bookings = mockStore.bookings.filter((x) => x.id !== id);
      return res.json({ ok: true });
    }
    await pool.query('DELETE FROM booking_requests WHERE id = $1', [id]);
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

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`zeroSecond läuft auf Port ${config.port} (${config.baseUrl}), DB: ${useMockDb ? 'In-Memory-Mock' : 'PostgreSQL'}, E-Mail-Versand: ${mailEnabled ? 'an' : 'aus'}`);
});

const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
