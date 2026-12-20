import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const MIGRATIONS_DIR = new URL('../migrations/', import.meta.url);

// Any fixed number works, as long as every migration run asks for the same one.
const MIGRATION_LOCK_ID = 313901;

export async function runMigrations(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename   TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const filenames = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith('.sql')).sort();
    for (const filename of filenames) {
      await applyMigration(client, filename);
    }
  } finally {
    await client.end();
  }
}

async function applyMigration(client, filename) {
  await client.query('BEGIN');
  try {
    // Held until COMMIT, so two deploys at once cannot apply the same file twice.
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_ID]);

    const { rowCount } = await client.query(
      'SELECT 1 FROM schema_migrations WHERE filename = $1',
      [filename],
    );
    if (rowCount === 0) {
      await client.query(await readFile(new URL(filename, MIGRATIONS_DIR), 'utf8'));
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      console.log(`Applied ${filename}`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

if (import.meta.main) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  await runMigrations(process.env.DATABASE_URL);
  console.log('Database is up to date');
}
