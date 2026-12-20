import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db.js';
import { addGuide, resetDatabase } from './helpers.js';

const app = createApp();

beforeAll(async () => {
  await resetDatabase();
  await addGuide();
});

afterAll(() => pool.end());

describe('GET /api/guide/categories', () => {
  it('lists the categories in their set order', async () => {
    const res = await request(app).get('/api/guide/categories');
    expect(res.status).toBe(200);
    expect(res.body.categories).toEqual([
      { slug: 'boarding-safety', name: 'Boarding safety' },
      { slug: 'fares-and-change', name: 'Fares and change' },
    ]);
  });
});

describe('GET /api/guide/entries', () => {
  function getEntries(query = {}) {
    return request(app).get('/api/guide/entries').query(query);
  }

  it('returns each entry with its category', async () => {
    const res = await getEntries();
    expect(res.status).toBe(200);
    expect(res.body.entries[0]).toEqual({
      id: 2,
      title: 'Wait for a full stop',
      body: 'Do not jump on while the trotro is rolling.',
      category: { slug: 'boarding-safety', name: 'Boarding safety' },
      updatedAt: expect.any(String),
    });
  });

  it.each([
    ['nothing, in category order', {}, [2, 1, 3]],
    ['category', { category: 'fares-and-change' }, [1, 3]],
    ['a word in the title, in any case', { search: 'CHANGE EARLY' }, [3]],
    ['a word in the body', { search: 'trotro' }, [2]],
    ['category and search together', { category: 'fares-and-change', search: 'stop' }, [3]],
    ['empty fields, which are ignored', { category: '', search: '' }, [2, 1, 3]],
    ['a category that does not exist', { category: 'weather' }, []],
    ['a % sign, which is not a wildcard', { search: '%' }, []],
  ])('filters by %s', async (_, query, expected) => {
    const res = await getEntries(query);
    expect(res.body.entries.map((entry) => entry.id)).toEqual(expected);
  });

  it('refuses two categories at once', async () => {
    expect((await getEntries({ category: ['a', 'b'] })).status).toBe(400);
  });
});
