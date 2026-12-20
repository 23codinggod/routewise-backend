import { pool, withTransaction } from '../db.js';
import { findOrCreateArea } from './areas.js';
import { containsPattern } from './searchPattern.js';

// Postgres returns NUMERIC as text to protect precision; float8 gives the client plain numbers.
export const JOURNEY_COLUMNS = `
  r.mode,
  json_build_object('id', o.id, 'name', o.name,
    'latitude', o.latitude::float8, 'longitude', o.longitude::float8) AS origin,
  json_build_object('id', d.id, 'name', d.name,
    'latitude', d.latitude::float8, 'longitude', d.longitude::float8) AS destination
`;

export const ROUTE_COLUMNS = `
  ${JOURNEY_COLUMNS},
  r.id, r.status,
  r.fare_ghs::float8 AS "fareGhs",
  r.travel_minutes AS "travelMinutes",
  r.peak_note AS "peakNote",
  r.created_at AS "createdAt"
`;

export const ROUTE_TABLES = `
  routes r
  JOIN areas o ON o.id = r.origin_area_id
  JOIN areas d ON d.id = r.destination_area_id
`;

function buildSearchConditions({ origin, destination, mode, minFare, maxFare }) {
  const conditions = ["r.status = 'approved'"];
  const values = [];

  function addCondition(expression, value) {
    values.push(value);
    conditions.push(`${expression} $${values.length}`);
  }

  if (origin) addCondition('o.name ILIKE', containsPattern(origin));
  if (destination) addCondition('d.name ILIKE', containsPattern(destination));
  if (mode) addCondition('r.mode =', mode);
  if (minFare !== undefined) addCondition('r.fare_ghs >=', minFare);
  if (maxFare !== undefined) addCondition('r.fare_ghs <=', maxFare);

  return { where: conditions.join(' AND '), values };
}

async function getRoutePage({ where, values, orderBy, page, limit }) {
  const [count, results] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM ${ROUTE_TABLES} WHERE ${where}`, values),
    pool.query(
      `SELECT ${ROUTE_COLUMNS} FROM ${ROUTE_TABLES} WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, (page - 1) * limit],
    ),
  ]);

  return { routes: results.rows, total: count.rows[0].total };
}

export async function searchApprovedRoutes({ page, limit, ...filters }) {
  const { where, values } = buildSearchConditions(filters);
  return getRoutePage({ where, values, orderBy: 'o.name, d.name, r.mode', page, limit });
}

export async function getRoutesForReview({ status, page, limit }) {
  return getRoutePage({
    where: '$1::route_status IS NULL OR r.status = $1',
    values: [status],
    orderBy: 'r.created_at DESC, r.id DESC',
    page,
    limit,
  });
}

export async function getApprovedRoute(routeId) {
  const { rows } = await pool.query(
    `SELECT ${ROUTE_COLUMNS} FROM ${ROUTE_TABLES} WHERE r.id = $1 AND r.status = 'approved'`,
    [routeId],
  );
  return rows[0];
}

async function getRoute(db, routeId) {
  const { rows } = await db.query(
    `SELECT ${ROUTE_COLUMNS} FROM ${ROUTE_TABLES} WHERE r.id = $1`,
    [routeId],
  );
  return rows[0];
}

// In a transaction, so a refused entry does not leave its place names behind.
export async function createPendingRoute(userId, route) {
  return withTransaction(async (client) => {
    const originId = await findOrCreateArea(client, route.origin);
    const destinationId = await findOrCreateArea(client, route.destination);
    const { rows } = await client.query(
      `INSERT INTO routes (origin_area_id, destination_area_id, mode, fare_ghs, travel_minutes,
                           peak_note, contributed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [originId, destinationId, route.mode, route.fareGhs, route.travelMinutes, route.peakNote,
        userId],
    );
    return getRoute(client, rows[0].id);
  });
}

// Returns undefined when there is no route with this id.
export async function updateRoute(adminId, routeId, changes) {
  return withTransaction(async (client) => {
    if (!(await getRoute(client, routeId))) return undefined;

    const originId = changes.origin && (await findOrCreateArea(client, changes.origin));
    const destinationId =
      changes.destination && (await findOrCreateArea(client, changes.destination));

    // COALESCE keeps the current value of any field that was not sent.
    await client.query(
      `UPDATE routes SET
         origin_area_id      = COALESCE($2, origin_area_id),
         destination_area_id = COALESCE($3, destination_area_id),
         mode                = COALESCE($4, mode),
         fare_ghs            = COALESCE($5, fare_ghs),
         travel_minutes      = COALESCE($6, travel_minutes),
         peak_note           = COALESCE($7, peak_note),
         status              = COALESCE($8, status),
         reviewed_by         = CASE WHEN $8 IS NULL THEN reviewed_by ELSE $9 END,
         reviewed_at         = CASE WHEN $8 IS NULL THEN reviewed_at ELSE now() END,
         updated_at          = now()
       WHERE id = $1`,
      [routeId, originId, destinationId, changes.mode, changes.fareGhs, changes.travelMinutes,
        changes.peakNote, changes.status, adminId],
    );
    return getRoute(client, routeId);
  });
}

// Returns false when there is no route with this id.
export async function deleteRoute(routeId) {
  const { rowCount } = await pool.query('DELETE FROM routes WHERE id = $1', [routeId]);
  return rowCount === 1;
}

// Every status, so contributors can see which entries are still waiting for review.
export async function getRoutesContributedBy(userId) {
  const { rows } = await pool.query(
    `SELECT ${ROUTE_COLUMNS} FROM ${ROUTE_TABLES}
     WHERE r.contributed_by = $1
     ORDER BY r.created_at DESC`,
    [userId],
  );
  return rows;
}
