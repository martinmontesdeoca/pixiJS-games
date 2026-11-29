import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
const url = new URL(process.env['DATABASE_URL'] ?? process.env['NETLIFY_DB_URL'] ?? '');
for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
const pool = new Pool({ connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 5000 });
try {
  await pool.query(await readFile('migrations/001_sessions.sql', 'utf8'));
  console.log('Database schema is ready.');
} catch {
  console.error('Database migration failed. Verify credentials and database access.');
  process.exitCode = 1;
} finally { await pool.end(); }
