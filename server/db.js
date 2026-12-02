import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

// Eigene Tabellen der Website (die Tabellen für Better Auth legt Better Auth selbst an)
export async function migrateApp() {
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

export async function waitForDb(tries = 30) {
  for (let i = 1; i <= tries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (i === tries) throw err;
      console.log(`Warte auf Datenbank … (${i}/${tries})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}
