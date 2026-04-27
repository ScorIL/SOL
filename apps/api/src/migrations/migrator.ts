import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Pool } from 'pg'

type Migration = Readonly<{ filename: string; sql: string }>

async function loadMigrations(migrationsDir: string): Promise<Migration[]> {
  const entries = await readdir(migrationsDir, { withFileTypes: true })
  const files = entries
    .filter((e) => e.isFile() && e.name.match(/^\d+_.*\.sql$/))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b))

  const migrations: Migration[] = []
  for (const filename of files) {
    const full = path.join(migrationsDir, filename)
    const sql = await readFile(full, 'utf8')
    migrations.push({ filename, sql })
  }
  return migrations
}

async function ensureMigrationsTable(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `)
}

async function appliedSet(pool: Pool): Promise<Set<string>> {
  const res = await pool.query<{ filename: string }>('SELECT filename FROM schema_migrations')
  return new Set(res.rows.map((r) => r.filename))
}

export async function runMigrations(pool: Pool, migrationsDir: string) {
  await ensureMigrationsTable(pool)
  const applied = await appliedSet(pool)
  const migrations = await loadMigrations(migrationsDir)

  for (const m of migrations) {
    if (applied.has(m.filename)) continue
    await pool.query('BEGIN')
    try {
      await pool.query(m.sql)
      await pool.query('INSERT INTO schema_migrations(filename) VALUES($1)', [m.filename])
      await pool.query('COMMIT')
    } catch (e) {
      await pool.query('ROLLBACK')
      throw e
    }
  }
}
