export async function findOrCreateArea(db, name) {
  // The no-op update makes Postgres return the id whether or not the area already existed.
  const { rows } = await db.query(
    `INSERT INTO areas (name) VALUES ($1)
     ON CONFLICT (lower(name)) DO UPDATE SET name = areas.name
     RETURNING id`,
    [name],
  );
  return rows[0].id;
}
