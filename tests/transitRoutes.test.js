import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';

const app = createApp();
let pendingRouteId;

beforeAll(async () => {
  await pool.query('TRUNCATE users, areas RESTART IDENTITY CASCADE');
  await pool.query(`
    INSERT INTO areas (name, latitude, longitude) VALUES
      ('Circle', 5.57, -0.21), ('Madina', 5.68, -0.17), ('Legon', 5.65, -0.19),
      ('Pokuase', 5.69, -0.28), ('Unlisted Junction', NULL, NULL)
  `);

  async function addRoute(origin, destination, mode, fare, status = 'approved') {
    const { rows } = await pool.query(
      `INSERT INTO routes (origin_area_id, destination_area_id, mode, fare_ghs,
                           travel_minutes, peak_note, status)
       SELECT o.id, d.id, $3, $4, 40, 'Slow after 5pm', $5
       FROM areas o, areas d WHERE o.name = $1 AND d.name = $2
       RETURNING id`,
      [origin, destination, mode, fare, status],
    );
    return rows[0].id;
  }

  await addRoute('Circle', 'Madina', 'trotro', 7.1);
  await addRoute('Circle', 'Pokuase', 'bus', 6);
  await addRoute('Madina', 'Legon', 'shared_taxi', 5.5);
  pendingRouteId = await addRoute('Circle', 'Unlisted Junction', 'trotro', 6.5, 'pending');
});

afterAll(() => pool.end());

async function search(query) {
  const res = await request(app).get('/api/routes').query(query);
  return { ...res.body, names: res.body.routes?.map((r) => `${r.origin.name}-${r.destination.name}`) };
}

describe('GET /api/routes', () => {
  it('lists approved routes only', async () => {
    const { names, total } = await search({});
    expect(names).toEqual(['Circle-Madina', 'Circle-Pokuase', 'Madina-Legon']);
    expect(total).toBe(3);
  });

  it('returns fares and coordinates as numbers', async () => {
    const { routes } = await search({ destination: 'Madina' });
    expect(routes[0]).toMatchObject({
      origin: { name: 'Circle', latitude: 5.57, longitude: -0.21 },
      mode: 'trotro',
      fareGhs: 7.1,
      travelMinutes: 40,
      peakNote: 'Slow after 5pm',
    });
  });

  it.each([
    ['part of an origin, in any case', { origin: 'circ' }, ['Circle-Madina', 'Circle-Pokuase']],
    ['destination', { destination: 'legon' }, ['Madina-Legon']],
    ['mode', { mode: 'bus' }, ['Circle-Pokuase']],
    ['lowest fare, inclusive', { minFare: 6 }, ['Circle-Madina', 'Circle-Pokuase']],
    ['highest fare, inclusive', { maxFare: 6 }, ['Circle-Pokuase', 'Madina-Legon']],
    ['several filters together', { origin: 'circle', maxFare: 6.5 }, ['Circle-Pokuase']],
    ['empty fields, which are ignored', { origin: '', mode: '', minFare: '', maxFare: '' },
      ['Circle-Madina', 'Circle-Pokuase', 'Madina-Legon']],
    ['a % sign, which is not a wildcard', { origin: '%' }, []],
    ['a quote, which cannot break the query', { origin: "' OR 1=1 --" }, []],
  ])('filters by %s', async (_, query, expected) => {
    expect((await search(query)).names).toEqual(expected);
  });

  it('splits results into pages', async () => {
    const { names, total, page } = await search({ limit: 2, page: 2 });
    expect(names).toEqual(['Madina-Legon']);
    expect(total).toBe(3);
    expect(page).toBe(2);
  });

  it.each([
    ['an unknown mode', { mode: 'okada' }, 'mode'],
    ['a fare that is not a number', { minFare: 'cheap' }, 'minFare'],
    ['a fare range that is backwards', { minFare: 9, maxFare: 5 }, 'maxFare'],
    ['a page below 1', { page: 0 }, 'page'],
  ])('refuses %s', async (_, query, field) => {
    const res = await request(app).get('/api/routes').query(query);
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(field);
  });
});

describe('GET /api/routes/:id', () => {
  it('returns one approved route', async () => {
    const { routes } = await search({ mode: 'bus' });
    const res = await request(app).get(`/api/routes/${routes[0].id}`);
    expect(res.status).toBe(200);
    expect(res.body.route).toEqual(routes[0]);
  });

  it('hides a pending route', async () => {
    const res = await request(app).get(`/api/routes/${pendingRouteId}`);
    expect(res.status).toBe(404);
  });

  it('refuses an id that is not a number', async () => {
    const res = await request(app).get('/api/routes/circle');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/areas', () => {
  it('leaves out a place known only from a pending route', async () => {
    const res = await request(app).get('/api/areas');
    expect(res.body.areas.map((area) => area.name)).toEqual(['Circle', 'Legon', 'Madina', 'Pokuase']);
  });
});
