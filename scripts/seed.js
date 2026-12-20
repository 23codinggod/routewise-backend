import bcrypt from 'bcrypt';
import { pool, withTransaction } from '../src/db.js';
import { bookmarkedTitles, categories, entries } from './seed-data/guide.js';
import { approvedRoutes, areas, delayReports, pendingRoutes, savedRoutes } from './seed-data/routes.js';

// The exam asks for working logins in the README, so these passwords are public on purpose.
const DEMO_COMMUTER = {
  email: 'testuser@example.com', password: 'password123', role: 'commuter',
  fullName: 'Efua Boateng', homeArea: 'Madina', workArea: 'Legon',
};
const DEMO_ADMIN = {
  email: 'admin@example.com', password: 'admin12345', role: 'admin',
  fullName: 'RouteWise Admin', homeArea: null, workArea: null,
};

async function seedAreas(db) {
  for (const { name, latitude, longitude } of areas) {
    await db.query(
      `INSERT INTO areas (name, latitude, longitude) VALUES ($1, $2, $3)
       ON CONFLICT (lower(name)) DO UPDATE
       SET latitude = excluded.latitude, longitude = excluded.longitude`,
      [name, latitude, longitude],
    );
  }
}

async function seedAccount(db, { email, password, role, fullName, homeArea, workArea }) {
  const { rows } = await db.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE
     SET password_hash = excluded.password_hash, role = excluded.role, last_active_at = now()
     RETURNING id`,
    [email, await bcrypt.hash(password, 10), role],
  );
  await db.query(
    `INSERT INTO profiles (user_id, full_name, home_area_id, work_area_id)
     VALUES ($1, $2, (SELECT id FROM areas WHERE name = $3), (SELECT id FROM areas WHERE name = $4))
     ON CONFLICT (user_id) DO UPDATE
     SET full_name = excluded.full_name, home_area_id = excluded.home_area_id,
         work_area_id = excluded.work_area_id, updated_at = now()`,
    [rows[0].id, fullName, homeArea, workArea],
  );
  return rows[0].id;
}

async function seedApprovedRoutes(db, adminId) {
  for (const route of approvedRoutes) {
    await db.query(
      `INSERT INTO routes (origin_area_id, destination_area_id, mode, fare_ghs, travel_minutes,
                           peak_note, status, contributed_by, reviewed_by, reviewed_at)
       SELECT o.id, d.id, $3, $4, $5, $6, 'approved', $7, $7, now()
       FROM areas o, areas d WHERE o.name = $1 AND d.name = $2
       ON CONFLICT (origin_area_id, destination_area_id, mode) WHERE status = 'approved' DO NOTHING`,
      [route.origin, route.destination, route.mode, route.fareGhs, route.travelMinutes,
        route.peakNote, adminId],
    );
  }
}

async function seedPendingRoutes(db, commuterId) {
  for (const route of pendingRoutes) {
    // Skipped if the route exists in any state, so one an admin has reviewed is not queued again.
    await db.query(
      `INSERT INTO routes (origin_area_id, destination_area_id, mode, fare_ghs, travel_minutes,
                           peak_note, contributed_by)
       SELECT o.id, d.id, $3, $4, $5, $6, $7
       FROM areas o, areas d
       WHERE o.name = $1 AND d.name = $2 AND NOT EXISTS (
         SELECT 1 FROM routes
         WHERE origin_area_id = o.id AND destination_area_id = d.id AND mode = $3
       )`,
      [route.origin, route.destination, route.mode, route.fareGhs, route.travelMinutes,
        route.peakNote, commuterId],
    );
  }
}

async function findRouteId(db, { origin, destination, mode }) {
  const { rows } = await db.query(
    `SELECT r.id FROM routes r
     JOIN areas o ON o.id = r.origin_area_id
     JOIN areas d ON d.id = r.destination_area_id
     WHERE o.name = $1 AND d.name = $2 AND r.mode = $3 AND r.status = 'approved'`,
    [origin, destination, mode],
  );
  return rows[0].id;
}

async function seedSavedRoutes(db, commuterId) {
  for (const route of savedRoutes) {
    await db.query(
      'INSERT INTO saved_routes (user_id, route_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [commuterId, await findRouteId(db, route)],
    );
  }
}

async function seedDelayReports(db, commuterId) {
  // Replaced on every run so the demo always shows updates from the last few hours.
  await db.query('DELETE FROM delay_reports WHERE user_id = $1', [commuterId]);
  for (const { route, type, delayMinutes, minutesAgo, note } of delayReports) {
    await db.query(
      `INSERT INTO delay_reports (route_id, user_id, type, delay_minutes, note, created_at)
       VALUES ($1, $2, $3, $4, $5, now() - make_interval(mins => $6))`,
      [await findRouteId(db, route), commuterId, type, delayMinutes, note, minutesAgo],
    );
  }
}

async function seedGuide(db, adminId, commuterId) {
  for (const [index, { slug, name }] of categories.entries()) {
    await db.query(
      `INSERT INTO guide_categories (slug, name, sort_order) VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO NOTHING`,
      [slug, name, index + 1],
    );
  }
  for (const { category, title, body } of entries) {
    await db.query(
      `INSERT INTO guide_entries (category_id, title, body, created_by)
       SELECT id, $2, $3, $4 FROM guide_categories WHERE slug = $1
       ON CONFLICT (title) DO NOTHING`,
      [category, title, body, adminId],
    );
  }
  await db.query(
    `INSERT INTO guide_bookmarks (user_id, entry_id)
     SELECT $1, id FROM guide_entries WHERE title = ANY($2)
     ON CONFLICT DO NOTHING`,
    [commuterId, bookmarkedTitles],
  );
}

await withTransaction(async (db) => {
  await seedAreas(db);
  const commuterId = await seedAccount(db, DEMO_COMMUTER);
  const adminId = await seedAccount(db, DEMO_ADMIN);
  await seedApprovedRoutes(db, adminId);
  await seedPendingRoutes(db, commuterId);
  await seedSavedRoutes(db, commuterId);
  await seedDelayReports(db, commuterId);
  await seedGuide(db, adminId, commuterId);
});
await pool.end();
console.log('Demo data is ready');
