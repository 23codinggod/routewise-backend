import { pool } from '../db.js';

async function getTotals() {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*) FROM routes WHERE status = 'approved')::int AS "totalRoutes",
       (SELECT count(*) FROM routes WHERE status = 'pending')::int AS "pendingRoutes",
       (SELECT count(*) FROM delay_reports)::int AS "delayUpdates",
       (SELECT count(*) FROM users
        WHERE role = 'commuter' AND last_active_at > now() - interval '30 days'
       )::int AS "activeCommuters"`,
  );
  return rows[0];
}

async function getReportsByHour() {
  // generate_series gives all 24 hours, so an hour without reports still gets a row.
  const { rows } = await pool.query(
    `SELECT hour,
            count(dr.id)::int AS reports,
            round(avg(dr.delay_minutes))::int AS "averageDelayMinutes"
     FROM generate_series(0, 23) AS hour
     LEFT JOIN delay_reports dr
       ON extract(hour FROM dr.created_at AT TIME ZONE 'Africa/Accra') = hour
       AND NOT EXISTS (SELECT 1 FROM report_flags f WHERE f.report_id = dr.id)
     GROUP BY hour
     ORDER BY hour`,
  );
  return rows;
}

export async function getStats() {
  const [totals, reportsByHour] = await Promise.all([getTotals(), getReportsByHour()]);
  return { ...totals, reportsByHour };
}
