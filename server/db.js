import pg from 'pg';
import { config } from './config.js';

// In-Memory-Fallback, falls keine PostgreSQL-Datenbank verbunden ist
export const mockStore = {
  settings: new Map(),
  bookings: [],
  nextBookingId: 1,
};

export let useMockDb = !config.databaseUrl;

const mockPool = {
  query: async () => ({ rows: [] }),
  connect: async () => ({
    query: async () => ({ rows: [] }),
    release: () => {},
  }),
  end: async () => {},
};

let realPool = null;
if (config.databaseUrl) {
  try {
    realPool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
  } catch {
    useMockDb = true;
  }
}

export const pool = realPool || mockPool;

// Eigene Tabellen der Website (die Tabellen für Better Auth legt Better Auth selbst an)
export async function migrateApp() {
  if (useMockDb) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key        text PRIMARY KEY,
      value      text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS booking_requests (
      id           serial PRIMARY KEY,
      created_at   timestamptz NOT NULL DEFAULT now(),
      status       text NOT NULL DEFAULT 'neu',
      kind         text NOT NULL,
      name         text NOT NULL,
      company      text,
      email        text NOT NULL,
      phone        text,
      place        text NOT NULL,
      event_type   text,
      guests       integer,
      message      text,
      event_date   date NOT NULL,
      start_time   text NOT NULL,
      hours        numeric(4,1) NOT NULL,
      night_hours  numeric(4,1) NOT NULL DEFAULT 0,
      net_total    numeric(10,2) NOT NULL,
      gross_total  numeric(10,2) NOT NULL,
      admin_note   text
    );
    CREATE INDEX IF NOT EXISTS booking_requests_date_idx ON booking_requests (event_date);
  `);
}

// Im Produktivbetrieb (Docker/Dokploy) länger auf PostgreSQL warten, damit nie versehentlich der In-Memory-Mock läuft
export async function waitForDb(tries = process.env.NODE_ENV === 'production' ? 30 : 3) {
  if (!realPool) {
    useMockDb = true;
    console.warn('[AI Studio] DATABASE_URL nicht gesetzt — In-Memory-Mock aktiv (Daten gehen bei Neustart verloren)');
    return false;
  }
  for (let i = 1; i <= tries; i++) {
    try {
      await realPool.query('SELECT 1');
      useMockDb = false;
      return true;
    } catch (err) {
      if (i === tries) {
        useMockDb = true;
        console.warn('[AI Studio] PostgreSQL nicht erreichbar — In-Memory-Mock aktiv:', err.message);
        return false;
      }
      console.log(`Warte auf Datenbank … (${i}/${tries})`);
      await new Promise((r) => setTimeout(r, process.env.NODE_ENV === 'production' ? 2000 : 1000));
    }
  }
  return false;
}
