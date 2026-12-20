import { pool } from '../db.js';

export async function findOrCreateArea(db, name) {
  // The no-op update makes Postgres return the id whether or not the area already existed.
  const { rows } = await db.query(
    `INSERT INTO areas (name) VALUES ($1)
     ON CONFLICT (lower(name)) DO UPDATE SET name = areas.name
     RETURNING id`,
    [name],
  );
  return rows[0].id;
}

// Leaves out places typed in by users until an admin approves a route that uses them.
export async function getKnownAreas() {
  const { rows } = await pool.query(
    `SELECT id, name, latitude::float8 AS latitude, longitude::float8 AS longitude
     FROM areas a
     WHERE latitude IS NOT NULL
        OR EXISTS (
          SELECT 1 FROM routes r
          WHERE r.status = 'approved' AND a.id IN (r.origin_area_id, r.destination_area_id)
        )
     ORDER BY name`,
  );
  return rows;
}
