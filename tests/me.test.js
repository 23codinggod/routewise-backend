import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';

let app;
let ama;
let kofi;

async function register(email, fullName) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'long-enough', fullName, homeArea: 'Madina', workArea: 'Legon' });
  return { ...res.body.user, token: res.body.token };
}

function as(user, method, path) {
  return request(app)[method](path).set('Authorization', `Bearer ${user.token}`);
}

beforeEach(async () => {
  app = createApp();
  await pool.query('TRUNCATE users, areas RESTART IDENTITY CASCADE');
  ama = await register('ama@example.com', 'Ama Mensah');
  kofi = await register('kofi@example.com', 'Kofi Owusu');
});

afterAll(() => pool.end());

describe.each([
  ['patch', '/api/me'],
])('%s %s without a valid login', (method, path) => {
  it('refuses a request with no token', async () => {
    expect((await request(app)[method](path)).status).toBe(401);
  });

  it('refuses a token signed with another secret', async () => {
    const forged = jwt.sign({}, 'some-other-secret', { subject: String(ama.id) });
    expect((await as({ token: forged }, method, path)).status).toBe(401);
  });
});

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
