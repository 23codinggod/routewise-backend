import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import {
  addReport,
  addRoute,
  ama,
  describeLoginRequired,
  requestAs,
  resetDatabase,
} from './helpers.js';

let app;
let routeId;

beforeEach(async () => {
  app = createApp();
  await resetDatabase();
  routeId = await addRoute();
});

afterAll(() => pool.end());

async function getReportIds(query = {}) {
  const res = await request(app).get('/api/reports').query(query);
  return res.body.reports.map((report) => report.id);
}

describe('GET /api/reports', () => {
  it('lists reports from every route, newest first', async () => {
    const busRouteId = await addRoute({ mode: 'bus' });
    const older = await addReport(routeId, { minutesAgo: 30 });
    const newest = await addReport(busRouteId, { minutesAgo: 1 });
    const oldest = await addReport(routeId, { minutesAgo: 60 });
    expect(await getReportIds()).toEqual([newest, older, oldest]);
  });

  it('filters by route and limits the number of reports', async () => {
    await addReport(await addRoute({ mode: 'bus' }));
    const older = await addReport(routeId, { minutesAgo: 30 });
    const newer = await addReport(routeId, { minutesAgo: 5 });
    expect(await getReportIds({ routeId })).toEqual([newer, older]);
    expect(await getReportIds({ routeId, limit: 1 })).toEqual([newer]);
  });

  it('hides flagged reports', async () => {
    const reportId = await addReport(routeId);
    await pool.query("INSERT INTO report_flags (report_id, reason) VALUES ($1, 'Wrong road')", [
      reportId,
    ]);
    expect(await getReportIds()).toEqual([]);
  });

  it('hides reports on a route that is no longer approved', async () => {
    await addReport(routeId);
    await pool.query("UPDATE routes SET status = 'rejected'");
    expect(await getReportIds()).toEqual([]);
  });

  it('keeps a report whose author has gone, without a name', async () => {
    await addReport(routeId);
    await pool.query('DELETE FROM users WHERE id = $1', [ama.id]);
    const res = await request(app).get('/api/reports');
    expect(res.body.reports).toEqual([expect.objectContaining({ reporterName: null })]);
  });

  it.each([{ routeId: 'circle' }, { limit: 0 }, { limit: 101 }])('refuses %o', async (query) => {
    expect((await request(app).get('/api/reports').query(query)).status).toBe(400);
  });
});

describeLoginRequired([['post', '/api/routes/1/reports']]);

describe('POST /api/routes/:id/reports', () => {
  const traffic = { type: 'traffic', delayMinutes: 25, note: 'Cars barely moving at Shiashie' };

  function report(body, id = routeId) {
    return requestAs(app, ama, 'post', `/api/routes/${id}/reports`).send(body);
  }

  it('logs an update, showing only the first name of the reporter', async () => {
    const res = await report(traffic);
    expect(res.status).toBe(201);
    expect(res.body.report).toMatchObject({
      ...traffic,
      routeId,
      origin: { name: 'Madina' },
      destination: { name: 'Legon' },
      mode: 'trotro',
      reporterName: 'Ama',
    });

    const feed = await request(app).get('/api/reports');
    expect(feed.body.reports).toEqual([res.body.report]);
  });

  it.each([undefined, '   '])('stores no note when it is sent as %o', async (note) => {
    const res = await report({ ...traffic, note });
    expect(res.status).toBe(201);
    expect(res.body.report.note).toBeNull();
  });

  it('accepts a clear road with no delay', async () => {
    expect((await report({ type: 'clear', delayMinutes: 0 })).status).toBe(201);
  });

  it.each([
    ['a clear road with a delay', { type: 'clear', delayMinutes: 5 }, 'delayMinutes'],
    ['a delay over 240 minutes', { ...traffic, delayMinutes: 241 }, 'delayMinutes'],
    ['a missing delay', { type: 'queue' }, 'delayMinutes'],
    ['an unknown type', { ...traffic, type: 'accident' }, 'type'],
    ['a note over 280 characters', { ...traffic, note: 'a'.repeat(281) }, 'note'],
  ])('refuses %s', async (_, body, field) => {
    const res = await report(body);
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  });

  it('refuses a pending route and one that does not exist', async () => {
    expect((await report(traffic, await addRoute({ status: 'pending' }))).status).toBe(404);
    expect((await report(traffic, 9999)).status).toBe(404);
  });
});
