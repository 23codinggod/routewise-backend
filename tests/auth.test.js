import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import { requireAdmin } from '../src/middleware/auth.js';

const ama = {
  email: 'ama@example.com',
  password: 'long-enough',
  fullName: 'Ama Mensah',
  homeArea: 'Madina',
  workArea: 'Legon',
};

let app;

beforeEach(async () => {
  // A new app has fresh rate limit counters, so one test cannot block the next.
  app = createApp();
  await pool.query('TRUNCATE users, areas RESTART IDENTITY CASCADE');
});

afterAll(() => pool.end());

function register(details = ama) {
  return request(app).post('/api/auth/register').send(details);
}

function login(email, password) {
  return request(app).post('/api/auth/login').send({ email, password });
}

describe('registration', () => {
  it('creates a commuter with a profile', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      email: 'ama@example.com',
      role: 'commuter',
      fullName: 'Ama Mensah',
      homeArea: 'Madina',
      workArea: 'Legon',
    });
  });

  it('stores a hash, never the password', async () => {
    await register();
    const { rows } = await pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).toMatch(/^\$2b\$10\$/);
  });

  it('ignores an attempt to register as an admin', async () => {
    const res = await register({ ...ama, role: 'admin' });
    expect(res.body.user.role).toBe('commuter');
  });

  it('refuses an email that is already used, whatever its letter case', async () => {
    await register();
    const res = await register({ ...ama, email: 'AMA@example.com' });
    expect(res.status).toBe(409);
  });

  it('reuses an area that differs only in case and spacing', async () => {
    await register();
    await register({ ...ama, email: 'kofi@example.com', homeArea: '  madina ' });
    const { rows } = await pool.query("SELECT name FROM areas WHERE lower(name) = 'madina'");
    expect(rows).toEqual([{ name: 'Madina' }]);
  });

  it('names each invalid field', async () => {
    const res = await register({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'fullName', 'password']);
  });

  it('refuses a password longer than bcrypt can read', async () => {
    const res = await register({ ...ama, password: 'a'.repeat(73) });
    expect(res.status).toBe(400);
  });

  it('rejects malformed JSON with a 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
  });
});

describe('login', () => {
  it('returns a token and the user', async () => {
    await register();
    const res = await login('Ama@Example.com', ama.password);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ama@example.com');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await register();
    const wrongPassword = await login(ama.email, 'wrong-password');
    const unknownEmail = await login('nobody@example.com', ama.password);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('blocks repeated failures', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await login('nobody@example.com', 'wrong-password');
    }
    const res = await login('nobody@example.com', 'wrong-password');
    expect(res.status).toBe(429);
    expect(res.body.error.message).toMatch(/Too many requests/);
  });
});

describe('GET /api/me', () => {
  function getMe(token) {
    return request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
  }

  it('returns the logged-in user', async () => {
    const { body } = await register();
    const res = await getMe(body.token);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(body.user);
  });

  it('refuses a request without a token', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
  });

  it('refuses a token signed with another secret', async () => {
    const { body } = await register();
    const forged = jwt.sign({}, 'some-other-secret', { subject: String(body.user.id) });
    expect((await getMe(forged)).status).toBe(401);
  });

  it('refuses an expired token', async () => {
    const { body } = await register();
    const expired = jwt.sign({}, process.env.JWT_SECRET, {
      subject: String(body.user.id),
      expiresIn: -1,
    });
    expect((await getMe(expired)).status).toBe(401);
  });

  it('refuses a valid token once the account is gone', async () => {
    const { body } = await register();
    await pool.query('DELETE FROM users WHERE id = $1', [body.user.id]);
    expect((await getMe(body.token)).status).toBe(401);
  });

  it('updates when the commuter was last active', async () => {
    const { body } = await register();
    await pool.query("UPDATE users SET last_active_at = now() - interval '2 days'");
    await getMe(body.token);
    const { rows } = await pool.query(
      "SELECT last_active_at > now() - interval '1 minute' AS recent FROM users",
    );
    expect(rows[0].recent).toBe(true);
  });
});

describe('requireAdmin', () => {
  it('lets an admin through', () => {
    let passed = false;
    requireAdmin({ user: { role: 'admin' } }, {}, () => {
      passed = true;
    });
    expect(passed).toBe(true);
  });

  it('stops a commuter with a 403', () => {
    expect(() => requireAdmin({ user: { role: 'commuter' } }, {}, () => {})).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });
});
