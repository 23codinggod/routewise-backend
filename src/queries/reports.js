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

const ADMIN_COLUMNS = `
  ${REPORT_COLUMNS},
  reporter.full_name AS "reporterName",
  CASE WHEN f.report_id IS NOT NULL THEN
    json_build_object('reason', f.reason, 'flaggedBy', flagger.full_name, 'flaggedAt', f.flagged_at)
  END AS flag
`;

const ADMIN_TABLES = `
  ${REPORT_TABLES}
  LEFT JOIN report_flags f ON f.report_id = dr.id
  LEFT JOIN profiles flagger ON flagger.user_id = f.flagged_by
`;

export async function getReportsForReview({ flagged, page, limit }) {
  const where = '$1::boolean IS NULL OR (f.report_id IS NOT NULL) = $1';

  const [count, results] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM ${ADMIN_TABLES} WHERE ${where}`, [flagged]),
    pool.query(
      `SELECT ${ADMIN_COLUMNS} FROM ${ADMIN_TABLES} WHERE ${where}
       ORDER BY dr.created_at DESC, dr.id DESC
       LIMIT $2 OFFSET $3`,
      [flagged, limit, (page - 1) * limit],
    ),
  ]);

  return { reports: results.rows, total: count.rows[0].total };
}

// Returns undefined when there is no report with this id.
export async function flagReport(adminId, reportId, reason) {
  // Flagging again replaces the reason, so an admin can correct it.
  const { rowCount } = await pool.query(
    `INSERT INTO report_flags (report_id, flagged_by, reason)
     SELECT id, $2, $3 FROM delay_reports WHERE id = $1
     ON CONFLICT (report_id) DO UPDATE
     SET flagged_by = excluded.flagged_by, reason = excluded.reason, flagged_at = now()`,
    [reportId, adminId, reason],
  );
  if (rowCount === 0) return undefined;

  const { rows } = await pool.query(
    `SELECT ${ADMIN_COLUMNS} FROM ${ADMIN_TABLES} WHERE dr.id = $1`,
    [reportId],
  );
  return rows[0];
}

export async function unflagReport(reportId) {
  await pool.query('DELETE FROM report_flags WHERE report_id = $1', [reportId]);
}
