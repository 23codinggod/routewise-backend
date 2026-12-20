import { pool } from '../db.js';
import { ROUTE_COLUMNS, ROUTE_TABLES } from './transitRoutes.js';

export async function getSavedRoutes(userId) {
  const { rows } = await pool.query(
    `SELECT ${ROUTE_COLUMNS}
     FROM ${ROUTE_TABLES}
     JOIN saved_routes s ON s.route_id = r.id
     WHERE s.user_id = $1 AND r.status = 'approved'
     ORDER BY s.saved_at DESC`,
    [userId],
  );
  return rows;
}

// Returns false when there is no approved route with this id.
export async function saveRoute(userId, routeId) {
  // The no-op update makes a route that is already saved count as a row, like a new one.
  const { rowCount } = await pool.query(
    `INSERT INTO saved_routes (user_id, route_id)
     SELECT $1, id FROM routes WHERE id = $2 AND status = 'approved'
     ON CONFLICT (user_id, route_id) DO UPDATE SET saved_at = saved_routes.saved_at`,
    [userId, routeId],
  );
  return rowCount === 1;
}

export async function unsaveRoute(userId, routeId) {
  await pool.query('DELETE FROM saved_routes WHERE user_id = $1 AND route_id = $2', [
    userId,
    routeId,
  ]);
}
