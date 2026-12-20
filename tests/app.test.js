import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('app', () => {
  it('reports that it is running', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns a JSON error for an unknown endpoint', async () => {
    const res = await request(app).get('/api/nowhere');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('No such endpoint.');
  });

  it.each(['https://23codinggod.github.io', 'http://localhost:5500', 'http://127.0.0.1:8080'])(
    'allows requests from %s',
    async (origin) => {
      const res = await request(app).get('/api/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    },
  );

  it.each(['https://example.com', 'http://localhost.example.com', 'https://23codinggod.github.io.example.com'])(
    'does not allow requests from %s',
    async (origin) => {
      const res = await request(app).get('/api/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    },
  );

  describe('rate limiting behind Render', () => {
    async function getRequestsLeft(forwardedFor) {
      const res = await request(app).get('/api/nowhere').set('X-Forwarded-For', forwardedFor);
      return Number(res.headers.ratelimit.match(/r=(\d+)/)[1]);
    }

    it('counts each visitor separately, whichever proxies they come through', async () => {
      expect(await getRequestsLeft('198.51.100.1, 172.70.0.1, 10.0.0.1')).toBe(299);
      expect(await getRequestsLeft('198.51.100.2, 172.70.0.1, 10.0.0.1')).toBe(299);
      expect(await getRequestsLeft('198.51.100.1, 172.70.0.9, 10.0.0.9')).toBe(298);
    });

    it('is not fooled by a visitor who sends a fake address', async () => {
      expect(await getRequestsLeft('198.51.100.3, 172.70.0.1, 10.0.0.1')).toBe(299);
      expect(await getRequestsLeft('1.2.3.4, 198.51.100.3, 172.70.0.1, 10.0.0.1')).toBe(298);
    });
  });
});
