import { pool } from '../db.js';
import { JOURNEY_COLUMNS, ROUTE_TABLES } from './transitRoutes.js';

const REPORT_COLUMNS = `
  ${JOURNEY_COLUMNS},
  dr.id, dr.type, dr.note,
  dr.route_id AS "routeId",
  dr.delay_minutes AS "delayMinutes",
  dr.created_at AS "createdAt"
`;

// The left join is there because a report outlives the account that wrote it.
const REPORT_TABLES = `
  ${ROUTE_TABLES}
  JOIN delay_reports dr ON dr.route_id = r.id
  LEFT JOIN profiles reporter ON reporter.user_id = dr.user_id
`;

// A full name next to a route and a time would tell strangers where someone travels.
const PUBLIC_REPORTER = `split_part(reporter.full_name, ' ', 1) AS "reporterName"`;

export async function getLatestReports({ routeId, limit }) {
  const { rows } = await pool.query(
    `SELECT ${REPORT_COLUMNS}, ${PUBLIC_REPORTER}
     FROM ${REPORT_TABLES}
     WHERE r.status = 'approved'
       AND NOT EXISTS (SELECT 1 FROM report_flags f WHERE f.report_id = dr.id)
       AND ($1::int IS NULL OR dr.route_id = $1)
     ORDER BY dr.created_at DESC, dr.id DESC
     LIMIT $2`,
    [routeId, limit],
  );
  return rows;
}

// Returns undefined when there is no approved route with this id.
export async function createReport(userId, routeId, { type, delayMinutes, note }) {
  const inserted = await pool.query(
    `INSERT INTO delay_reports (route_id, user_id, type, delay_minutes, note)
     SELECT id, $2, $3, $4, $5 FROM routes WHERE id = $1 AND status = 'approved'
     RETURNING id`,
    [routeId, userId, type, delayMinutes, note || null],
  );
  if (inserted.rowCount === 0) return undefined;

  const { rows } = await pool.query(
    `SELECT ${REPORT_COLUMNS}, ${PUBLIC_REPORTER} FROM ${REPORT_TABLES} WHERE dr.id = $1`,
    [inserted.rows[0].id],
  );
  return rows[0];
}
