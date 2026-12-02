import crypto from 'node:crypto';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { pool, useMockDb } from './db.js';
import { config } from './config.js';

// Better Auth: E-Mail + Passwort, nur für den Admin-Bereich.
// Öffentliche Registrierung ist gesperrt (siehe server/index.js), der Admin wird beim Start angelegt.
export const auth = config.databaseUrl
  ? betterAuth({
      database: pool,
      secret: config.authSecret,
      baseURL: config.baseUrl,
      trustedOrigins: [config.baseUrl],
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 10,
      },
      session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 Tage
        updateAge: 60 * 60 * 24,
      },
    })
  : null;

const mockSessions = new Map();
let mockAdmin = config.admin.email && config.admin.password
  ? { email: config.admin.email, password: config.admin.password, name: config.admin.name || 'Admin' }
  : null;

function parseCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export async function getAdminSession(req) {
  if (!useMockDb && auth) {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    return session ? session.user : null;
  }
  const token = parseCookie(req.headers.cookie, 'zs_mock_session');
  if (!token) return null;
  return mockSessions.get(token) || null;
}

export function createAuthMiddleware() {
  const realHandler = auth ? toNodeHandler(auth) : null;
  return async (req, res, next) => {
    if (!useMockDb && realHandler) {
      return realHandler(req, res, next);
    }
    // In-Memory-Fallback für Admin-Auth ohne Datenbank
    let body = '';
    for await (const chunk of req) body += chunk;
    let parsed = {};
    try {
      parsed = body ? JSON.parse(body) : {};
    } catch {
      parsed = {};
    }

    const sub = req.path.replace(/^\/api\/auth/, '');
    if (req.method === 'POST' && sub === '/sign-in/email') {
      const email = String(parsed.email || '').trim();
      const password = String(parsed.password || '');
      if (!mockAdmin || email !== mockAdmin.email || password !== mockAdmin.password) {
        return res.status(401).json({ error: 'E-Mail oder Passwort falsch.' });
      }
      const token = crypto.randomBytes(24).toString('hex');
      mockSessions.set(token, { email: mockAdmin.email, name: mockAdmin.name });
      res.setHeader('Set-Cookie', `zs_mock_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`);
      return res.json({ user: { email: mockAdmin.email, name: mockAdmin.name } });
    }
    if (req.method === 'POST' && sub === '/sign-out') {
      const token = parseCookie(req.headers.cookie, 'zs_mock_session');
      if (token) mockSessions.delete(token);
      res.setHeader('Set-Cookie', 'zs_mock_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      return res.json({ ok: true });
    }
    if (req.method === 'POST' && sub === '/change-password') {
      const token = parseCookie(req.headers.cookie, 'zs_mock_session');
      const user = token ? mockSessions.get(token) : null;
      if (!user || !mockAdmin) return res.status(401).json({ error: 'Nicht angemeldet' });
      if (parsed.currentPassword !== mockAdmin.password) {
        return res.status(400).json({ error: 'Aktuelles Passwort ist falsch.' });
      }
      if (typeof parsed.newPassword !== 'string' || parsed.newPassword.length < 10) {
        return res.status(400).json({ error: 'Mindestens 10 Zeichen.' });
      }
      mockAdmin.password = parsed.newPassword;
      if (parsed.revokeOtherSessions) {
        for (const k of mockSessions.keys()) {
          if (k !== token) mockSessions.delete(k);
        }
      }
      return res.json({ ok: true });
    }
    return res.status(404).json({ error: 'Nicht gefunden' });
  };
}

export async function migrateAuth() {
  if (useMockDb || !auth) return;
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) {
    console.log('Better Auth: Datenbanktabellen werden angelegt/aktualisiert …');
    await runMigrations();
  }
}

// Legt den Admin-Account aus ADMIN_EMAIL / ADMIN_PASSWORD an, falls es noch keinen Benutzer gibt.
export async function ensureAdmin() {
  if (useMockDb || !auth) {
    if (!mockAdmin) {
      console.warn('Kein Admin vorhanden: ADMIN_EMAIL und ADMIN_PASSWORD setzen für Admin-Login.');
    }
    return;
  }
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM "user"');
  if (rows[0].n > 0) return;
  const { email, password, name } = config.admin;
  if (!email || !password) {
    console.warn('Kein Admin vorhanden: ADMIN_EMAIL und ADMIN_PASSWORD setzen und neu starten.');
    return;
  }
  await auth.api.signUpEmail({ body: { email, password, name } });
  console.log(`Admin-Account angelegt: ${email}`);
}
