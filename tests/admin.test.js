import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import {
  addGuide,
  addReport,
  addRoute,
  admin,
  ama,
  describeLoginRequired,
  kofi,
  requestAs,
  resetDatabase,
} from './helpers.js';

const ADMIN_ENDPOINTS = [
  ['get', '/api/admin/routes'],
  ['patch', '/api/admin/routes/1'],
  ['delete', '/api/admin/routes/1'],
  ['get', '/api/admin/reports'],
  ['put', '/api/admin/reports/1/flag'],
  ['delete', '/api/admin/reports/1/flag'],
  ['post', '/api/admin/guide/entries'],
  ['patch', '/api/admin/guide/entries/1'],
  ['delete', '/api/admin/guide/entries/1'],
  ['get', '/api/admin/stats'],
];

let app;

beforeEach(async () => {
  app = createApp();
  await resetDatabase();
});

afterAll(() => pool.end());

function asAdmin(method, path) {
  return requestAs(app, admin, method, `/api/admin${path}`);
}

async function countRows(table) {
  const { rows } = await pool.query(`SELECT count(*)::int AS total FROM ${table}`);
  return rows[0].total;
}

describeLoginRequired(ADMIN_ENDPOINTS);

describe('admin role', () => {
  it.each(ADMIN_ENDPOINTS)('stops a commuter at %s %s', async (method, path) => {
    const res = await requestAs(app, ama, method, path);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('Only admins can do this.');
  });

  it('does not let contributors approve or remove their own routes', async () => {
    const routeId = await addRoute({ status: 'pending', contributedBy: ama.id });
    await requestAs(app, ama, 'patch', `/api/admin/routes/${routeId}`).send({ status: 'approved' });
    await requestAs(app, ama, 'delete', `/api/admin/routes/${routeId}`);
    const { rows } = await pool.query('SELECT status FROM routes');
    expect(rows).toEqual([{ status: 'pending' }]);
  });

  it('stops an admin who has lost the role, even with an old token', async () => {
    expect((await asAdmin('get', '/routes')).status).toBe(200);
    await pool.query("UPDATE users SET role = 'commuter' WHERE id = $1", [admin.id]);
    expect((await asAdmin('get', '/routes')).status).toBe(403);
  });
});

describe('GET /api/admin/routes', () => {
  it('lists every status, newest first, and filters by status', async () => {
    const approved = await addRoute();
    const pending = await addRoute({ status: 'pending' });
    const rejected = await addRoute({ status: 'rejected' });

    const all = await asAdmin('get', '/routes');
    expect(all.body).toMatchObject({ total: 3, page: 1, limit: 20 });
    expect(all.body.routes.map((route) => route.id)).toEqual([rejected, pending, approved]);

    const queue = await asAdmin('get', '/routes?status=pending');
    expect(queue.body.total).toBe(1);
    expect(queue.body.routes).toEqual([expect.objectContaining({ id: pending, status: 'pending' })]);
  });

  it('splits results into pages', async () => {
    const oldest = await addRoute({ status: 'pending' });
    await addRoute({ status: 'pending' });
    const res = await asAdmin('get', '/routes?limit=1&page=2');
    expect(res.body.total).toBe(2);
    expect(res.body.routes.map((route) => route.id)).toEqual([oldest]);
  });

  it('refuses an unknown status', async () => {
    expect((await asAdmin('get', '/routes?status=hidden')).status).toBe(400);
  });
});

describe('PATCH /api/admin/routes/:id', () => {
  function updateRoute(routeId, changes) {
    return asAdmin('patch', `/routes/${routeId}`).send(changes);
  }

  it('approves a route, which makes it public, and records who did it', async () => {
    const routeId = await addRoute({ status: 'pending' });
    const res = await updateRoute(routeId, { status: 'approved' });
    expect(res.status).toBe(200);
    expect(res.body.route.status).toBe('approved');
    expect((await request(app).get(`/api/routes/${routeId}`)).status).toBe(200);

    const { rows } = await pool.query('SELECT reviewed_by, reviewed_at FROM routes');
    expect(rows).toEqual([{ reviewed_by: admin.id, reviewed_at: expect.any(Date) }]);
  });

  it('rejects an approved route, which hides it', async () => {
    const routeId = await addRoute();
    await updateRoute(routeId, { status: 'rejected' });
    expect((await request(app).get(`/api/routes/${routeId}`)).status).toBe(404);
  });

  it('changes one field and leaves the rest', async () => {
    const routeId = await addRoute({ status: 'pending' });
    const res = await updateRoute(routeId, { fareGhs: 7.5 });
    expect(res.body.route).toMatchObject({
      origin: { name: 'Madina' },
      destination: { name: 'Legon' },
      mode: 'trotro',
      fareGhs: 7.5,
      travelMinutes: 15,
      peakNote: 'Busy before lectures',
      status: 'pending',
    });
    const { rows } = await pool.query('SELECT reviewed_by, reviewed_at FROM routes');
    expect(rows).toEqual([{ reviewed_by: null, reviewed_at: null }]);
  });

  it('changes every field at once', async () => {
    const changes = { mode: 'bus', fareGhs: 9, travelMinutes: 40, peakNote: 'Slow at Shiashie' };
    const res = await updateRoute(await addRoute({ status: 'pending' }), {
      ...changes,
      origin: 'Adenta',
      destination: 'Osu',
      status: 'approved',
    });
    expect(res.body.route).toMatchObject({
      ...changes,
      origin: { name: 'Adenta' },
      destination: { name: 'Osu' },
      status: 'approved',
    });
  });

  it('refuses to approve a second entry for the same journey and mode', async () => {
    await addRoute();
    const duplicate = await addRoute({ status: 'pending' });
    expect((await updateRoute(duplicate, { status: 'approved' })).status).toBe(409);
  });

  it('refuses a new destination that matches the current origin', async () => {
    const res = await updateRoute(await addRoute(), { destination: 'madina' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('destination');
  });

  it.each([
    ['an empty edit', {}],
    ['a return to pending', { status: 'pending' }],
    ['a fare of zero', { fareGhs: 0 }],
    ['a null peak-hour note', { peakNote: null }],
  ])('refuses %s', async (_, changes) => {
    expect((await updateRoute(await addRoute(), changes)).status).toBe(400);
  });

  it('returns 404 for an unknown route, and does not keep the new place', async () => {
    expect((await updateRoute(9999, { origin: 'Nungua' })).status).toBe(404);
    expect(await countRows('areas')).toBe(2);
  });
});

describe('DELETE /api/admin/routes/:id', () => {
  it('removes a route with its reports and saves', async () => {
    const routeId = await addRoute();
    await addReport(routeId);
    await requestAs(app, kofi, 'put', `/api/me/saved-routes/${routeId}`);

    expect((await asAdmin('delete', `/routes/${routeId}`)).status).toBe(204);
    expect(await countRows('routes')).toBe(0);
    expect(await countRows('delay_reports')).toBe(0);
    expect(await countRows('saved_routes')).toBe(0);
  });

  it('returns 404 for a route that is already gone', async () => {
    expect((await asAdmin('delete', '/routes/9999')).status).toBe(404);
  });
});

describe('report flags', () => {
  let reportId;

  beforeEach(async () => {
    reportId = await addReport(await addRoute());
  });

  function flag(reason, id = reportId) {
    return asAdmin('put', `/reports/${id}/flag`).send({ reason });
  }

  async function getPublicReportIds() {
    const res = await request(app).get('/api/reports');
    return res.body.reports.map((report) => report.id);
  }

  it('hides a flagged report from the public, and shows it again once unflagged', async () => {
    expect(await getPublicReportIds()).toEqual([reportId]);
    await flag('Road was clear');
    expect(await getPublicReportIds()).toEqual([]);

    expect((await asAdmin('delete', `/reports/${reportId}/flag`)).status).toBe(204);
    expect((await asAdmin('delete', `/reports/${reportId}/flag`)).status).toBe(204);
    expect(await getPublicReportIds()).toEqual([reportId]);
  });

  it('returns the full name of the reporter and who flagged it', async () => {
    const res = await flag('Road was clear');
    expect(res.status).toBe(200);
    expect(res.body.report).toMatchObject({
      id: reportId,
      reporterName: 'Ama Mensah',
      flag: {
        reason: 'Road was clear',
        flaggedBy: 'Abena Admin',
        flaggedAt: expect.any(String),
      },
    });
  });

  it('replaces the reason when a report is flagged again', async () => {
    await flag('Road was clear');
    const res = await flag('Wrong route');
    expect(res.body.report.flag.reason).toBe('Wrong route');
    expect(await countRows('report_flags')).toBe(1);
  });

  it('refuses a blank reason, a missing reason and an unknown report', async () => {
    expect((await flag('  ')).status).toBe(400);
    expect((await flag(undefined)).status).toBe(400);
    expect((await flag('Road was clear', 9999)).status).toBe(404);
  });

  it('lists reports with their flags, and filters by flagged', async () => {
    const routeId = await addRoute({ mode: 'bus' });
    const unflaggedId = await addReport(routeId, { minutesAgo: 10 });
    await flag('Road was clear');

    const all = await asAdmin('get', '/reports');
    expect(all.body).toMatchObject({ total: 2, page: 1, limit: 20 });
    expect(all.body.reports.map((report) => report.id)).toEqual([reportId, unflaggedId]);
    expect(all.body.reports[1].flag).toBeNull();

    const flagged = await asAdmin('get', '/reports?flagged=true');
    expect(flagged.body.reports.map((report) => report.id)).toEqual([reportId]);
    const unflagged = await asAdmin('get', '/reports?flagged=false');
    expect(unflagged.body.reports.map((report) => report.id)).toEqual([unflaggedId]);
  });

  it('refuses a flagged filter that is not true or false', async () => {
    expect((await asAdmin('get', '/reports?flagged=maybe')).status).toBe(400);
  });
});

describe('guide entries', () => {
  beforeEach(addGuide);

  const newEntry = {
    title: 'Let people get down first',
    body: 'Stand to the side of the door until everyone is out.',
    categorySlug: 'boarding-safety',
  };

  function createEntry(changes = {}) {
    return asAdmin('post', '/guide/entries').send({ ...newEntry, ...changes });
  }

  function updateEntry(entryId, changes) {
    return asAdmin('patch', `/guide/entries/${entryId}`).send(changes);
  }

  async function getPublicEntry(entryId) {
    const res = await request(app).get('/api/guide/entries');
    return res.body.entries.find((entry) => entry.id === entryId);
  }

  it('creates an entry that the public can read', async () => {
    const res = await createEntry();
    expect(res.status).toBe(201);
    expect(res.body.entry).toMatchObject({
      title: newEntry.title,
      body: newEntry.body,
      category: { slug: 'boarding-safety', name: 'Boarding safety' },
    });
    expect(await getPublicEntry(res.body.entry.id)).toEqual(res.body.entry);
  });

  it('changes one field and leaves the rest', async () => {
    const before = await getPublicEntry(1);
    const res = await updateEntry(1, { title: 'Carry coins and small notes' });
    expect(res.status).toBe(200);
    expect(res.body.entry).toMatchObject({
      title: 'Carry coins and small notes',
      body: before.body,
      category: before.category,
    });
    expect(Date.parse(res.body.entry.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
  });

  it('moves an entry to another category', async () => {
    const res = await updateEntry(1, { categorySlug: 'boarding-safety' });
    expect(res.body.entry.category.slug).toBe('boarding-safety');
  });

  it('refuses a title that is already used', async () => {
    expect((await createEntry({ title: 'Carry small notes' })).status).toBe(409);
    expect((await updateEntry(2, { title: 'Carry small notes' })).status).toBe(409);
  });

  it('refuses a category that does not exist', async () => {
    const created = await createEntry({ categorySlug: 'weather' });
    expect(created.status).toBe(400);
    expect(created.body.error.fields).toHaveProperty('categorySlug');
    expect((await updateEntry(1, { categorySlug: '' })).status).toBe(400);
  });

  it('refuses missing fields, a blank title and an empty edit', async () => {
    const missing = await asAdmin('post', '/guide/entries').send({});
    expect(Object.keys(missing.body.error.fields).sort()).toEqual(['body', 'categorySlug', 'title']);
    expect((await createEntry({ title: '  ' })).status).toBe(400);
    expect((await updateEntry(1, {})).status).toBe(400);
  });

  it('deletes an entry and its bookmarks', async () => {
    await requestAs(app, ama, 'put', '/api/me/bookmarks/1');
    expect((await asAdmin('delete', '/guide/entries/1')).status).toBe(204);
    expect(await getPublicEntry(1)).toBeUndefined();
    expect(await countRows('guide_bookmarks')).toBe(0);
  });

  it('returns 404 for an entry that does not exist', async () => {
    expect((await updateEntry(9999, { title: 'Anything' })).status).toBe(404);
    expect((await asAdmin('delete', '/guide/entries/9999')).status).toBe(404);
  });
});

describe('GET /api/admin/stats', () => {
  async function getStats() {
    const res = await asAdmin('get', '/stats');
    expect(res.status).toBe(200);
    return res.body;
  }

  it('counts approved and pending routes, and every delay update', async () => {
    const routeId = await addRoute();
    await addRoute({ mode: 'bus' });
    await addRoute({ status: 'pending' });
    await addRoute({ status: 'rejected' });
    await addReport(routeId);
    const flaggedId = await addReport(routeId);
    await asAdmin('put', `/reports/${flaggedId}/flag`).send({ reason: 'Road was clear' });

    expect(await getStats()).toMatchObject({ totalRoutes: 2, pendingRoutes: 1, delayUpdates: 2 });
  });

  it('counts commuters seen in the last 30 days, but not admins', async () => {
    expect((await getStats()).activeCommuters).toBe(2);
    await pool.query("UPDATE users SET last_active_at = now() - interval '31 days' WHERE id = $1", [
      kofi.id,
    ]);
    expect((await getStats()).activeCommuters).toBe(1);
  });

  it('groups reports by hour in Accra, leaving out flagged ones', async () => {
    const routeId = await addRoute();
    await pool.query(
      `INSERT INTO delay_reports (route_id, type, delay_minutes, created_at) VALUES
         ($1, 'traffic', 20, '2026-12-01T17:05:00Z'),
         ($1, 'traffic', 41, '2026-12-02T17:55:00Z'),
         ($1, 'queue', 10, '2026-12-02T06:30:00Z'),
         ($1, 'delay', 240, '2026-12-02T17:10:00Z')`,
      [routeId],
    );
    await pool.query(
      `INSERT INTO report_flags (report_id, reason)
       SELECT id, 'Wrong route' FROM delay_reports WHERE delay_minutes = 240`,
    );

    const { reportsByHour } = await getStats();
    expect(reportsByHour.map((row) => row.hour)).toEqual([...Array(24).keys()]);
    expect(reportsByHour[6]).toEqual({ hour: 6, reports: 1, averageDelayMinutes: 10 });
    expect(reportsByHour[17]).toEqual({ hour: 17, reports: 2, averageDelayMinutes: 31 });
    expect(reportsByHour[12]).toEqual({ hour: 12, reports: 0, averageDelayMinutes: null });
  });
});
