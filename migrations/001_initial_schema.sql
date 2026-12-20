CREATE TYPE user_role    AS ENUM ('commuter', 'admin');
CREATE TYPE transit_mode AS ENUM ('trotro', 'shared_taxi', 'bus');
CREATE TYPE route_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE report_type  AS ENUM ('traffic', 'queue', 'delay', 'clear');

-- Login identity and role
CREATE TABLE users (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email          VARCHAR(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash  TEXT NOT NULL,
  role           user_role NOT NULL DEFAULT 'commuter',
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Places used by routes and profiles. Coordinates are null until known.
CREATE TABLE areas (
  id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name      VARCHAR(80) NOT NULL CHECK (name = btrim(name) AND name <> ''),
  latitude  NUMERIC(8,5) CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(8,5) CHECK (longitude BETWEEN -180 AND 180),
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE UNIQUE INDEX areas_name_key ON areas (lower(name));

-- One profile per user
CREATE TABLE profiles (
  user_id      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name    VARCHAR(100) NOT NULL CHECK (btrim(full_name) <> ''),
  home_area_id INTEGER REFERENCES areas(id) ON DELETE SET NULL,
  work_area_id INTEGER REFERENCES areas(id) ON DELETE SET NULL, -- work or campus
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Directory entries and their review state
CREATE TABLE routes (
  id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  origin_area_id      INTEGER NOT NULL REFERENCES areas(id) ON DELETE RESTRICT,
  destination_area_id INTEGER NOT NULL REFERENCES areas(id) ON DELETE RESTRICT,
  mode                transit_mode NOT NULL,
  fare_ghs            NUMERIC(6,2) NOT NULL CHECK (fare_ghs > 0),
  travel_minutes      SMALLINT NOT NULL CHECK (travel_minutes BETWEEN 1 AND 300),
  peak_note           VARCHAR(500) NOT NULL CHECK (btrim(peak_note) <> ''),
  status              route_status NOT NULL DEFAULT 'pending',
  contributed_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (origin_area_id <> destination_area_id)
);
-- Only one live entry per journey and mode; duplicates may wait in the queue.
CREATE UNIQUE INDEX routes_one_approved_key
  ON routes (origin_area_id, destination_area_id, mode) WHERE status = 'approved';
CREATE INDEX routes_destination_idx ON routes (destination_area_id);
CREATE INDEX routes_status_fare_idx ON routes (status, fare_ghs);
CREATE INDEX routes_contributor_idx ON routes (contributed_by);

-- Favourites
CREATE TABLE saved_routes (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, route_id)
);
CREATE INDEX saved_routes_route_idx ON saved_routes (route_id);

-- Live updates on a route
CREATE TABLE delay_reports (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  route_id      INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  user_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  type          report_type NOT NULL,
  delay_minutes SMALLINT NOT NULL CHECK (delay_minutes BETWEEN 0 AND 240),
  note          VARCHAR(280),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (type <> 'clear' OR delay_minutes = 0)
);
CREATE INDEX delay_reports_route_recent_idx ON delay_reports (route_id, created_at DESC);
CREATE INDEX delay_reports_recent_idx ON delay_reports (created_at DESC);
CREATE INDEX delay_reports_user_idx ON delay_reports (user_id);

-- At most one flag per report; removing the row unflags it
CREATE TABLE report_flags (
  report_id  INTEGER PRIMARY KEY REFERENCES delay_reports(id) ON DELETE CASCADE,
  flagged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reason     VARCHAR(280) NOT NULL CHECK (btrim(reason) <> ''),
  flagged_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Safety guide
CREATE TABLE guide_categories (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       VARCHAR(40) NOT NULL UNIQUE,
  name       VARCHAR(80) NOT NULL UNIQUE,
  sort_order SMALLINT NOT NULL DEFAULT 0
);
CREATE TABLE guide_entries (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES guide_categories(id) ON DELETE RESTRICT,
  title       VARCHAR(120) NOT NULL UNIQUE,
  body        TEXT NOT NULL CHECK (btrim(body) <> ''),
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX guide_entries_category_idx ON guide_entries (category_id);

CREATE TABLE guide_bookmarks (
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_id      INTEGER NOT NULL REFERENCES guide_entries(id) ON DELETE CASCADE,
  bookmarked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, entry_id)
);
CREATE INDEX guide_bookmarks_entry_idx ON guide_bookmarks (entry_id);
