import { pool } from '../db.js';
import { containsPattern } from './searchPattern.js';

const ENTRY_COLUMNS = `
  e.id, e.title, e.body,
  json_build_object('slug', c.slug, 'name', c.name) AS category,
  e.updated_at AS "updatedAt"
`;

const ENTRY_TABLES = 'guide_entries e JOIN guide_categories c ON c.id = e.category_id';

export async function getGuideCategories() {
  const { rows } = await pool.query('SELECT slug, name FROM guide_categories ORDER BY sort_order');
  return rows;
}

export async function searchGuideEntries({ category, search }) {
  const { rows } = await pool.query(
    `SELECT ${ENTRY_COLUMNS} FROM ${ENTRY_TABLES}
     WHERE ($1::text IS NULL OR c.slug = $1)
       AND ($2::text IS NULL OR e.title ILIKE $2 OR e.body ILIKE $2)
     ORDER BY c.sort_order, e.id`,
    [category, search && containsPattern(search)],
  );
  return rows;
}

export async function getBookmarkedEntries(userId) {
  const { rows } = await pool.query(
    `SELECT ${ENTRY_COLUMNS} FROM ${ENTRY_TABLES}
     JOIN guide_bookmarks b ON b.entry_id = e.id
     WHERE b.user_id = $1
     ORDER BY b.bookmarked_at DESC`,
    [userId],
  );
  return rows;
}

// Returns false when there is no entry with this id.
export async function bookmarkEntry(userId, entryId) {
  // The no-op update makes an entry that is already bookmarked count as a row, like a new one.
  const { rowCount } = await pool.query(
    `INSERT INTO guide_bookmarks (user_id, entry_id)
     SELECT $1, id FROM guide_entries WHERE id = $2
     ON CONFLICT (user_id, entry_id) DO UPDATE SET bookmarked_at = guide_bookmarks.bookmarked_at`,
    [userId, entryId],
  );
  return rowCount === 1;
}

export async function removeBookmark(userId, entryId) {
  await pool.query('DELETE FROM guide_bookmarks WHERE user_id = $1 AND entry_id = $2', [
    userId,
    entryId,
  ]);
}

export async function getCategoryId(slug) {
  const { rows } = await pool.query('SELECT id FROM guide_categories WHERE slug = $1', [slug]);
  return rows[0]?.id;
}

async function getGuideEntry(entryId) {
  const { rows } = await pool.query(
    `SELECT ${ENTRY_COLUMNS} FROM ${ENTRY_TABLES} WHERE e.id = $1`,
    [entryId],
  );
  return rows[0];
}

export async function createGuideEntry(adminId, { title, body, categoryId }) {
  const { rows } = await pool.query(
    `INSERT INTO guide_entries (category_id, title, body, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [categoryId, title, body, adminId],
  );
  return getGuideEntry(rows[0].id);
}

// Returns undefined when there is no entry with this id.
export async function updateGuideEntry(entryId, { title, body, categoryId }) {
  // COALESCE keeps the current value of any field that was not sent.
  await pool.query(
    `UPDATE guide_entries SET
       title       = COALESCE($2, title),
       body        = COALESCE($3, body),
       category_id = COALESCE($4, category_id),
       updated_at  = now()
     WHERE id = $1`,
    [entryId, title, body, categoryId],
  );
  return getGuideEntry(entryId);
}

// Returns false when there is no entry with this id.
export async function deleteGuideEntry(entryId) {
  const { rowCount } = await pool.query('DELETE FROM guide_entries WHERE id = $1', [entryId]);
  return rowCount === 1;
}
