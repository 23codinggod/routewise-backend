import { pool, withTransaction } from '../db.js';
import { findOrCreateArea } from './areas.js';

export async function createCommuter({ email, passwordHash, fullName, homeArea, workArea }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
      [email, passwordHash],
    );
    const userId = rows[0].id;

    const homeAreaId = homeArea ? await findOrCreateArea(client, homeArea) : null;
    const workAreaId = workArea ? await findOrCreateArea(client, workArea) : null;
    await client.query(
      `INSERT INTO profiles (user_id, full_name, home_area_id, work_area_id)
       VALUES ($1, $2, $3, $4)`,
      [userId, fullName, homeAreaId, workAreaId],
    );
    return userId;
  });
}

export async function getLoginDetails(email) {
  const { rows } = await pool.query(
    'SELECT id, password_hash AS "passwordHash" FROM users WHERE email = $1',
    [email],
  );
  return rows[0];
}

export async function getUserById(userId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, p.full_name AS "fullName",
            home.name AS "homeArea", work.name AS "workArea"
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     LEFT JOIN areas home ON home.id = p.home_area_id
     LEFT JOIN areas work ON work.id = p.work_area_id
     WHERE u.id = $1`,
    [userId],
  );
  return rows[0];
}

// The hourly condition avoids a database write on every single request.
export async function recordActivity(userId) {
  await pool.query(
    `UPDATE users SET last_active_at = now()
     WHERE id = $1 AND last_active_at < now() - interval '1 hour'`,
    [userId],
  );
}
