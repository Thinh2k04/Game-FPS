import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// load PG_* settings from the project's .env (Node 22 built-in, no dotenv needed)
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch { /* use real env vars */ }

const config = {
  host: process.env.PG_HOST || 'localhost',
  port: Number(process.env.PG_PORT || 5432),
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD || '',
  database: process.env.PG_DATABASE || 'Game'
};

const pool = new pg.Pool({ ...config, max: 10 });

// create the database itself on first run (connects to the default "postgres" db)
async function ensureDatabase() {
  const admin = new pg.Client({ ...config, database: 'postgres' });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.database]);
    if (!rowCount) {
      await admin.query(`CREATE DATABASE "${config.database.replace(/"/g, '""')}"`);
      console.log(`🗄️  Đã tạo database "${config.database}"`);
    }
  } finally { await admin.end(); }
}

export async function initDb() {
  await ensureDatabase();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      nickname TEXT NOT NULL,
      avatar TEXT DEFAULT 'soldier_1',
      level INTEGER DEFAULT 1,
      exp INTEGER DEFAULT 0,
      coins INTEGER DEFAULT 1000,
      kills INTEGER DEFAULT 0,
      wins INTEGER DEFAULT 0,
      matches INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS friends (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT DEFAULT 'accepted',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_id, friend_id)
    );
    CREATE TABLE IF NOT EXISTS matches (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rank INTEGER NOT NULL,
      kills INTEGER NOT NULL DEFAULT 0,
      won BOOLEAN NOT NULL DEFAULT FALSE,
      survived INTEGER NOT NULL DEFAULT 0,
      exp_gain INTEGER NOT NULL DEFAULT 0,
      coin_gain INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS matches_user_idx ON matches (user_id, created_at DESC);
  `);
  console.log(`🗄️  PostgreSQL: ${config.user}@${config.host}:${config.port}/${config.database}`);
}

// first row or null
export async function one(sql, params) { return (await pool.query(sql, params)).rows[0] || null; }
export const query = (sql, params) => pool.query(sql, params);
export default pool;
