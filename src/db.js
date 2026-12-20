import pg from 'pg';
import { config } from './config.js';

export const UNIQUE_VIOLATION = '23505';

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });

// Neon closes idle connections when it sleeps. Without a listener that would crash the server.
pool.on('error', (error) => {
  console.error('Idle database connection lost:', error.message);
});

export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
