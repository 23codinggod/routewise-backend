import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import { createToken } from '../src/tokens.js';

// These ids match the order of the users inserted by resetDatabase.
export const ama = { id: 1, token: createToken(1) };
export const kofi = { id: 2, token: createToken(2) };
export const admin = { id: 3, token: createToken(3) };

// One query, because registering users through the API before every test is slow.
export async function resetDatabase() {
  await pool.query(`
    TRUNCATE users, areas, guide_categories RESTART IDENTITY CASCADE;
    INSERT INTO areas (name) VALUES ('Madina'), ('Legon');
    INSERT INTO users (email, password_hash, role) VALUES
      ('ama@example.com', 'not used here', 'commuter'),
      ('kofi@example.com', 'not used here', 'commuter'),
      ('admin@example.com', 'not used here', 'admin');
    INSERT INTO profiles (user_id, full_name, home_area_id, work_area_id) VALUES
      (1, 'Ama Mensah', 1, 2), (2, 'Kofi Owusu', 1, 2), (3, 'Abena Admin', NULL, NULL);
  `);
}

export async function addRoute({ mode = 'trotro', status = 'approved', contributedBy = null } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO routes (origin_area_id, destination_area_id, mode, fare_ghs, travel_minutes,
                         peak_note, status, contributed_by)
     SELECT o.id, d.id, $1, 6, 15, 'Busy before lectures', $2, $3
     FROM areas o, areas d WHERE o.name = 'Madina' AND d.name = 'Legon'
     RETURNING id`,
    [mode, status, contributedBy],
  );
  return rows[0].id;
}

export async function addReport(routeId, { type = 'traffic', delayMinutes = 10, minutesAgo = 0 } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO delay_reports (route_id, user_id, type, delay_minutes, created_at)
     VALUES ($1, $2, $3, $4, now() - make_interval(mins => $5))
     RETURNING id`,
    [routeId, ama.id, type, delayMinutes, minutesAgo],
  );
  return rows[0].id;
}

// Out of order on purpose: the API has to sort the categories by sort_order.
export async function addGuide() {
  await pool.query(`
    INSERT INTO guide_categories (slug, name, sort_order) VALUES
      ('fares-and-change', 'Fares and change', 2), ('boarding-safety', 'Boarding safety', 1);
    INSERT INTO guide_entries (category_id, title, body) VALUES
      (1, 'Carry small notes', 'A large note is hard to change in the morning.'),
      (2, 'Wait for a full stop', 'Do not jump on while the trotro is rolling.'),
      (1, 'Ask for your change early', 'Remind the mate well before your stop.');
  `);
}

export function requestAs(app, user, method, path) {
  return request(app)[method](path).set('Authorization', `Bearer ${user.token}`);
}

export function describeLoginRequired(endpoints) {
  describe.each(endpoints)('%s %s without a valid login', (method, path) => {
    it('refuses a request with no token', async () => {
      expect((await request(createApp())[method](path)).status).toBe(401);
    });

    it('refuses a token signed with another secret', async () => {
      const forged = { token: jwt.sign({}, 'some-other-secret', { subject: String(ama.id) }) };
      expect((await requestAs(createApp(), forged, method, path)).status).toBe(401);
    });
  });
}
