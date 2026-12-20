import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import {
  addGuide,
  addRoute,
  ama,
  describeLoginRequired,
  kofi,
  requestAs,
  resetDatabase,
} from './helpers.js';

let app;

function as(user, method, path) {
  return requestAs(app, user, method, path);
}

beforeEach(async () => {
  app = createApp();
  await resetDatabase();
});

afterAll(() => pool.end());

describeLoginRequired([
  ['patch', '/api/me'],
  ['get', '/api/me/saved-routes'],
  ['put', '/api/me/saved-routes/1'],
  ['delete', '/api/me/saved-routes/1'],
  ['get', '/api/me/routes'],
  ['get', '/api/me/bookmarks'],
  ['put', '/api/me/bookmarks/1'],
  ['delete', '/api/me/bookmarks/1'],
]);

describe('PATCH /api/me', () => {
  function updateProfile(changes) {
    return as(ama, 'patch', '/api/me').send(changes);
  }

  it('changes one field and leaves the rest', async () => {
    const res = await updateProfile({ homeArea: 'Adenta' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      fullName: 'Ama Mensah',
      homeArea: 'Adenta',
      workArea: 'Legon',
    });
  });

  it('changes every field and keeps the changes', async () => {
    const changes = { fullName: 'Ama Serwaa', homeArea: 'Osu', workArea: 'Circle' };
    await updateProfile(changes);
    const res = await as(ama, 'get', '/api/me');
    expect(res.body.user).toMatchObject(changes);
  });

  it('clears an area sent as null', async () => {
    const res = await updateProfile({ workArea: null });
    expect(res.body.user).toMatchObject({ homeArea: 'Madina', workArea: null });
  });

  it('reuses an existing area whatever its letter case', async () => {
    const res = await updateProfile({ homeArea: 'LEGON' });
    expect(res.body.user.homeArea).toBe('Legon');
  });

  it.each([
    ['an empty body', {}],
    ['a blank name', { fullName: '   ' }],
    ['a null name', { fullName: null }],
    ['a one-letter area', { homeArea: 'A' }],
  ])('refuses %s', async (_, changes) => {
    expect((await updateProfile(changes)).status).toBe(400);
  });

  it('ignores role and email', async () => {
    const res = await updateProfile({ fullName: 'Ama S', role: 'admin', email: 'new@example.com' });
    expect(res.body.user).toMatchObject({ role: 'commuter', email: 'ama@example.com' });
    expect((await updateProfile({ role: 'admin' })).status).toBe(400);
  });

  it('does not touch another user', async () => {
    await updateProfile({ fullName: 'Ama Serwaa', homeArea: null });
    const res = await as(kofi, 'get', '/api/me');
    expect(res.body.user).toMatchObject({ fullName: 'Kofi Owusu', homeArea: 'Madina' });
  });
});

describe('saved routes', () => {
  function save(user, routeId) {
    return as(user, 'put', `/api/me/saved-routes/${routeId}`);
  }

  function unsave(user, routeId) {
    return as(user, 'delete', `/api/me/saved-routes/${routeId}`);
  }

  async function getSavedIds(user) {
    const res = await as(user, 'get', '/api/me/saved-routes');
    return res.body.routes.map((route) => route.id);
  }

  it('starts empty', async () => {
    const res = await as(ama, 'get', '/api/me/saved-routes');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ routes: [] });
  });

  it('lists full route details, last saved first', async () => {
    const trotro = await addRoute({ mode: 'trotro' });
    const taxi = await addRoute({ mode: 'shared_taxi' });
    expect((await save(ama, trotro)).status).toBe(204);
    expect((await save(ama, taxi)).status).toBe(204);

    const res = await as(ama, 'get', '/api/me/saved-routes');
    expect(res.body.routes.map((route) => route.id)).toEqual([taxi, trotro]);
    expect(res.body.routes[0]).toMatchObject({
      origin: { name: 'Madina' },
      destination: { name: 'Legon' },
      mode: 'shared_taxi',
      fareGhs: 6,
    });
  });

  it('keeps one entry when a route is saved twice', async () => {
    const routeId = await addRoute();
    await save(ama, routeId);
    expect((await save(ama, routeId)).status).toBe(204);
    expect(await getSavedIds(ama)).toEqual([routeId]);
  });

  it('refuses a pending route and one that does not exist', async () => {
    const pendingId = await addRoute({ status: 'pending' });
    expect((await save(ama, pendingId)).status).toBe(404);
    expect((await save(ama, 9999)).status).toBe(404);
  });

  it('refuses an id that is not a number', async () => {
    expect((await save(ama, 'circle')).status).toBe(400);
    expect((await unsave(ama, 'circle')).status).toBe(400);
  });

  it('removes a route, and removing it again is harmless', async () => {
    const routeId = await addRoute();
    await save(ama, routeId);
    expect((await unsave(ama, routeId)).status).toBe(204);
    expect((await unsave(ama, routeId)).status).toBe(204);
    expect(await getSavedIds(ama)).toEqual([]);
  });

  it('keeps every list private to its owner', async () => {
    const routeId = await addRoute();
    await save(ama, routeId);
    expect(await getSavedIds(kofi)).toEqual([]);

    await unsave(kofi, routeId);
    expect(await getSavedIds(ama)).toEqual([routeId]);
  });

  it('hides a saved route that is no longer approved', async () => {
    const routeId = await addRoute();
    await save(ama, routeId);
    await pool.query("UPDATE routes SET status = 'rejected' WHERE id = $1", [routeId]);
    expect(await getSavedIds(ama)).toEqual([]);
  });
});

describe('GET /api/me/routes', () => {
  it('lists own entries in every status, newest first', async () => {
    for (const status of ['approved', 'rejected', 'pending']) {
      await addRoute({ status, contributedBy: ama.id });
    }
    const res = await as(ama, 'get', '/api/me/routes');
    expect(res.status).toBe(200);
    expect(res.body.routes.map((route) => route.status)).toEqual(['pending', 'rejected', 'approved']);
  });

  it('leaves out entries from other people', async () => {
    await addRoute({ contributedBy: kofi.id });
    await addRoute({ mode: 'bus' });
    const res = await as(ama, 'get', '/api/me/routes');
    expect(res.body).toEqual({ routes: [] });
  });
});

describe('guide bookmarks', () => {
  beforeEach(addGuide);

  function bookmark(user, entryId) {
    return as(user, 'put', `/api/me/bookmarks/${entryId}`);
  }

  function removeBookmark(user, entryId) {
    return as(user, 'delete', `/api/me/bookmarks/${entryId}`);
  }

  async function getBookmarkedIds(user) {
    const res = await as(user, 'get', '/api/me/bookmarks');
    return res.body.entries.map((entry) => entry.id);
  }

  it('lists full entries, last bookmarked first', async () => {
    expect((await bookmark(ama, 2)).status).toBe(204);
    expect((await bookmark(ama, 1)).status).toBe(204);
    const res = await as(ama, 'get', '/api/me/bookmarks');
    expect(res.status).toBe(200);
    expect(res.body.entries.map((entry) => entry.id)).toEqual([1, 2]);
    expect(res.body.entries[0]).toMatchObject({
      title: 'Carry small notes',
      category: { slug: 'fares-and-change' },
    });
  });

  it('can be added and removed twice without harm', async () => {
    await bookmark(ama, 1);
    expect((await bookmark(ama, 1)).status).toBe(204);
    expect(await getBookmarkedIds(ama)).toEqual([1]);

    expect((await removeBookmark(ama, 1)).status).toBe(204);
    expect((await removeBookmark(ama, 1)).status).toBe(204);
    expect(await getBookmarkedIds(ama)).toEqual([]);
  });

  it('refuses an entry that does not exist and an id that is not a number', async () => {
    expect((await bookmark(ama, 9999)).status).toBe(404);
    expect((await bookmark(ama, 'fares')).status).toBe(400);
    expect((await removeBookmark(ama, 'fares')).status).toBe(400);
  });

  it('keeps every list private to its owner', async () => {
    await bookmark(ama, 1);
    expect(await getBookmarkedIds(kofi)).toEqual([]);
    await removeBookmark(kofi, 1);
    expect(await getBookmarkedIds(ama)).toEqual([1]);
  });
});
