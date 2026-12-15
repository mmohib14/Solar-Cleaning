import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';

export type DbDialect = 'mysql' | 'sqlite';
export type SqlParam = string | number | boolean | Buffer | Uint8Array | null;

let activeDialect: DbDialect = 'sqlite';
let sqliteDb: DatabaseSync | null = null;
let mysqlPool: mysql.Pool | null = null;

function hasMysqlConfig(): boolean {
  return Boolean(
    (process.env.MYSQL_HOST || '').trim() &&
      (process.env.MYSQL_USER || '').trim() &&
      (process.env.MYSQL_DATABASE || '').trim()
  );
}

const SQLITE_SCHEMA_STATEMENTS = [
  `PRAGMA foreign_keys = ON`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT NULL,
    session_version INTEGER NOT NULL DEFAULT 1,
    totp_secret TEXT NULL,
    totp_enabled INTEGER NOT NULL DEFAULT 0,
    reset_token_hash TEXT NULL,
    reset_expires_at TEXT NULL,
    last_login_at TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    street_address TEXT NULL,
    zip TEXT NULL,
    notes TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    short_title TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    hero_description TEXT NOT NULL,
    starting_price REAL NOT NULL DEFAULT 0,
    features_json TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT NOT NULL UNIQUE,
    customer_id INTEGER NULL REFERENCES customers(id) ON DELETE SET NULL,
    purpose TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'New',
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    street_address TEXT NULL,
    zip TEXT NULL,
    panel_count INTEGER NULL,
    roof_height INTEGER NULL,
    accessibility TEXT NULL,
    service_slug TEXT NULL,
    preferred_date TEXT NULL,
    preferred_time TEXT NULL,
    estimated_min REAL NULL,
    estimated_max REAL NULL,
    quoted_price REAL NULL,
    message TEXT NULL,
    notes TEXT NULL,
    leadsmart_status TEXT NOT NULL DEFAULT 'pending',
    leadsmart_external_id TEXT NULL,
    leadsmart_attempts INTEGER NOT NULL DEFAULT 0,
    leadsmart_last_error TEXT NULL,
    submission_hash TEXT NULL,
    source TEXT NOT NULL DEFAULT 'web_form',
    callback_pending INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_hash ON leads(submission_hash)`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    customer_id INTEGER NULL REFERENCES customers(id) ON DELETE SET NULL,
    service_slug TEXT NOT NULL,
    scheduled_date TEXT NULL,
    scheduled_time TEXT NULL,
    timezone TEXT NOT NULL DEFAULT 'America/New_York',
    status TEXT NOT NULL DEFAULT 'Pending',
    quoted_price REAL NULL,
    reminder_sent INTEGER NOT NULL DEFAULT 0,
    notes TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NULL REFERENCES leads(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    neighborhood TEXT NULL,
    zip TEXT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    is_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS pricing (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rule_key TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    category TEXT NOT NULL,
    unit_price REAL NOT NULL DEFAULT 0,
    min_price REAL NOT NULL DEFAULT 0,
    multiplier REAL NOT NULL DEFAULT 1,
    description TEXT NULL,
    is_owner_configured INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    cadence TEXT NOT NULL,
    price_label TEXT NOT NULL,
    base_price REAL NOT NULL DEFAULT 0,
    description TEXT NOT NULL,
    features_json TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS call_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NULL REFERENCES leads(id) ON DELETE SET NULL,
    caller_name TEXT NOT NULL,
    caller_phone TEXT NOT NULL,
    zip TEXT NULL,
    direction TEXT NOT NULL DEFAULT 'inbound',
    outcome TEXT NOT NULL,
    followup_needed INTEGER NOT NULL DEFAULT 0,
    followup_completed INTEGER NOT NULL DEFAULT 0,
    duration_minutes INTEGER NOT NULL DEFAULT 0,
    notes TEXT NULL,
    logged_by_user_id INTEGER NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS consents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL DEFAULT 'tcpa_contact',
    consent_text TEXT NOT NULL,
    consented INTEGER NOT NULL DEFAULT 1,
    ip_address TEXT NULL,
    user_agent TEXT NULL,
    consented_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS uploads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    storage_provider TEXT NOT NULL,
    object_key TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    exif_stripped INTEGER NOT NULL DEFAULT 1,
    preview_blob BLOB NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS leadsmart_sync_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL,
    http_status INTEGER NULL,
    request_payload TEXT NULL,
    response_body TEXT NULL,
    error_message TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 4,
    next_run_at TEXT NOT NULL,
    last_error TEXT NULL,
    completed_at TEXT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_jobs_status_run ON jobs(status, next_run_at)`,
];

export async function initDatabase(): Promise<DbDialect> {
  if (hasMysqlConfig()) {
    try {
      mysqlPool = mysql.createPool({
        host: process.env.MYSQL_HOST,
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE,
        waitForConnections: true,
        connectionLimit: process.env.VERCEL === '1' ? 2 : 10,
        timezone: 'Z',
      });
      await mysqlPool.query('SELECT 1');
      const schemaSql = fs.readFileSync(
        path.resolve(process.cwd(), 'migrations/schema.mysql.sql'),
        'utf-8'
      );
      for (const stmt of schemaSql.split(/;\s*\n/)) {
        const clean = stmt.trim();
        if (clean) await mysqlPool.query(clean);
      }
      activeDialect = 'mysql';
      return activeDialect;
    } catch (err) {
      mysqlPool = null;
      if (process.env.VERCEL === '1') {
        console.error('[DB] MySQL unavailable in the Vercel runtime:', err);
        throw new Error('Vercel requires a reachable MySQL database; SQLite fallback is not persistent.');
      }
      console.warn('[DB] MySQL unavailable, falling back to local SQLite persistence:', err);
    }
  }

  if (process.env.VERCEL === '1') {
    throw new Error('Vercel deployments require MySQL environment variables; SQLite is local-preview only.');
  }

  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'mclean_solar.db');
  sqliteDb = new DatabaseSync(dbPath);
  for (const stmt of SQLITE_SCHEMA_STATEMENTS) {
    sqliteDb.exec(stmt);
  }
  activeDialect = 'sqlite';
  return activeDialect;
}

export function getDialect(): DbDialect {
  return activeDialect;
}

export function nowSqlExpr(): string {
  return activeDialect === 'mysql' ? 'NOW()' : 'CURRENT_TIMESTAMP';
}

function normalizeMysqlParams(params: SqlParam[]): (string | number | boolean | Buffer | null)[] {
  return params.map((p) => {
    if (p instanceof Uint8Array && !Buffer.isBuffer(p)) {
      return Buffer.from(p);
    }
    return p;
  });
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T[]> {
  if (activeDialect === 'mysql' && mysqlPool) {
    const [rows] = await mysqlPool.execute(sql, normalizeMysqlParams(params));
    return rows as T[];
  }
  if (!sqliteDb) throw new Error('Database not initialized.');
  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...(params as (string | number | Uint8Array | null)[])) as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function executeSql(
  sql: string,
  params: SqlParam[] = []
): Promise<{ insertId: number; affectedRows: number }> {
  if (activeDialect === 'mysql' && mysqlPool) {
    const [result] = await mysqlPool.execute(sql, normalizeMysqlParams(params));
    const header = result as mysql.ResultSetHeader;
    return {
      insertId: Number(header.insertId || 0),
      affectedRows: Number(header.affectedRows || 0),
    };
  }
  if (!sqliteDb) throw new Error('Database not initialized.');
  const stmt = sqliteDb.prepare(sql);
  const info = stmt.run(...(params as (string | number | Uint8Array | null)[]));
  return {
    insertId: Number(info.lastInsertRowid || 0),
    affectedRows: Number(info.changes || 0),
  };
}
