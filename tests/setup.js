import pg from 'pg';
import { runMigrations } from '../scripts/migrate.js';

function databaseLocation(connectionString) {
  const { hostname, pathname } = new URL(connectionString);
  // Neon's pooled and direct hosts differ only by "-pooler" but reach the same database.
  return hostname.replace('-pooler', '') + pathname;
}

export default async function setup() {
  const { DATABASE_URL, TEST_DATABASE_URL } = process.env;

  if (!TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL before running the tests');
  if (DATABASE_URL && databaseLocation(DATABASE_URL) === databaseLocation(TEST_DATABASE_URL)) {
    throw new Error('TEST_DATABASE_URL points at the main database. The tests would erase it.');
  }

  await runMigrations(TEST_DATABASE_URL);

  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  await client.query('TRUNCATE users, areas, guide_categories RESTART IDENTITY CASCADE');
  await client.end();
}
