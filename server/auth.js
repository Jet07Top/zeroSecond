import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { pool } from './db.js';
import { config } from './config.js';

// Better Auth: E-Mail + Passwort, nur für den Admin-Bereich.
// Öffentliche Registrierung ist gesperrt (siehe server/index.js), der Admin wird beim Start angelegt.
export const auth = betterAuth({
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
});

export async function migrateAuth() {
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) {
    console.log('Better Auth: Datenbanktabellen werden angelegt/aktualisiert …');
    await runMigrations();
  }
}

// Legt den Admin-Account aus ADMIN_EMAIL / ADMIN_PASSWORD an, falls es noch keinen Benutzer gibt.
export async function ensureAdmin() {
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
