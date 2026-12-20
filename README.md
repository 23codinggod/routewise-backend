# RouteWise Commute: Backend

## Project overview

RouteWise Commute is an urban transit guide for Accra. Commuters can look up trotro, shared taxi and bus routes with typical fares, travel times and peak-hour notes. They can also save routes, report delays, and read a safety and etiquette guide. Admins review contributed routes, flag inaccurate reports and manage the guide.

This repository holds the REST API, built with Node.js, Express and PostgreSQL. The website is in [routewise-frontend](https://github.com/23codinggod/routewise-frontend).

## Deployment links

- Backend (Render): https://routewise-backend-esdi.onrender.com (check: [/api/health](https://routewise-backend-esdi.onrender.com/api/health))
- Frontend (GitHub Pages): https://23codinggod.github.io/routewise-frontend/

Render's free tier sleeps after 15 minutes without visitors, so the first request can take about a minute.

## Login details

- Commuter account: `Username: testuser@example.com | Password: password123`
- Admin account: `Username: admin@example.com | Password: admin12345`

## Feature checklist

Ticked items work in the API. The [frontend README](https://github.com/23codinggod/routewise-frontend#feature-checklist) shows which ones have a page on the website.

**1. Commuter accounts and saved routes**
- [x] User registration and login
- [x] Profile with a home/work or campus area
- [x] Save favourite routes
- [x] Edit profile details

**2. Route and fare directory**
- [x] Browse route entries
- [x] Contribute route entries
- [x] Search and filter by origin, destination, transit mode or fare range

**3. Live delay reports and commuter education**
- [x] Log traffic, queue and delay updates on a route
- [x] View recent status updates
- [x] Safety and etiquette guide
- [x] Filter the guide
- [x] Bookmark guide entries

**4. Admin route verification and analytics**
- [x] Admin actions restricted to an admin role
- [x] Approve, edit or remove route entries
- [x] Flag inaccurate reports
- [x] Manage guide entries
- [x] Summary statistics

## Run it locally

You need Node.js 24 and a PostgreSQL server with two empty databases, one for the app and one for the tests.

```bash
git clone https://github.com/23codinggod/routewise-backend.git
cd routewise-backend
npm install
cp .env.example .env
```

Fill in `.env`, then:

```bash
npm run migrate
npm run seed
npm run dev
```

The API runs at `http://localhost:3000`. Check it at `http://localhost:3000/api/health`.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server and restarts it when a file changes |
| `npm run migrate` | Applies new files in `migrations/` |
| `npm run seed` | Restores the demo accounts, routes, reports and guide entries. Safe to run again |
| `npm test` | Runs the API tests. This empties the database in `TEST_DATABASE_URL` |

## API endpoints

| Method and path | Who | What it does |
|---|---|---|
| GET `/api/health` | Anyone | Confirms the server is awake |
| POST `/api/auth/register` | Anyone | Creates a commuter account and returns a token |
| POST `/api/auth/login` | Anyone | Returns a token |
| GET `/api/me` | Logged in | Returns the current user and profile |
| PATCH `/api/me` | Logged in | Changes `fullName`, `homeArea` or `workArea`. Send `null` to clear an area |
| GET `/api/me/saved-routes` | Logged in | Lists saved routes, last saved first |
| PUT `/api/me/saved-routes/:routeId` | Logged in | Saves an approved route |
| DELETE `/api/me/saved-routes/:routeId` | Logged in | Removes a saved route |
| GET `/api/me/routes` | Logged in | Lists the user's own contributed routes, including pending ones |
| GET `/api/me/bookmarks` | Logged in | Lists bookmarked guide entries, last bookmarked first |
| PUT `/api/me/bookmarks/:entryId` | Logged in | Bookmarks a guide entry |
| DELETE `/api/me/bookmarks/:entryId` | Logged in | Removes a bookmark |
| GET `/api/areas` | Anyone | Lists places, with map coordinates where known |
| GET `/api/routes` | Anyone | Lists approved routes. Filters: `origin`, `destination`, `mode`, `minFare`, `maxFare`, `page`, `limit` |
| GET `/api/routes/:id` | Anyone | Returns one approved route |
| POST `/api/routes` | Logged in | Contributes a route, which waits for an admin to approve it. Needs `origin`, `destination`, `mode`, `fareGhs`, `travelMinutes` and `peakNote` |
| POST `/api/routes/:id/reports` | Logged in | Logs an update. Needs `type` (`traffic`, `queue`, `delay` or `clear`) and `delayMinutes`; `note` is optional |
| GET `/api/reports` | Anyone | Lists the latest updates, without flagged ones. Filters: `routeId`, `limit` |
| GET `/api/guide/categories` | Anyone | Lists guide categories |
| GET `/api/guide/entries` | Anyone | Lists guide entries. Filters: `category` (its slug), `search` |
| GET `/api/admin/routes` | Admin | Lists routes in every status. Filters: `status`, `page`, `limit` |
| PATCH `/api/admin/routes/:id` | Admin | Edits a route, or sets its `status` to `approved` or `rejected` |
| DELETE `/api/admin/routes/:id` | Admin | Deletes a route with its reports and saves |
| GET `/api/admin/reports` | Admin | Lists reports with their flags. Filters: `flagged`, `page`, `limit` |
| PUT `/api/admin/reports/:id/flag` | Admin | Flags a report as inaccurate and hides it from the public. Needs `reason` |
| DELETE `/api/admin/reports/:id/flag` | Admin | Removes a flag |
| POST `/api/admin/guide/entries` | Admin | Creates a guide entry. Needs `title`, `body` and `categorySlug` |
| PATCH `/api/admin/guide/entries/:id` | Admin | Edits a guide entry |
| DELETE `/api/admin/guide/entries/:id` | Admin | Deletes a guide entry |
| GET `/api/admin/stats` | Admin | Returns `totalRoutes`, `pendingRoutes`, `delayUpdates`, `activeCommuters` and `reportsByHour` |

Logged-in and admin requests send the header `Authorization: Bearer <token>`. Without a valid token the answer is 401, and a commuter who calls an admin endpoint gets 403.

In the statistics, an active commuter is one who used the site while logged in during the last 30 days. `delayUpdates` counts every update logged, while `reportsByHour` leaves out flagged ones.

## Where the demo fares come from

Fares were collected in December 2026, after the 8% increase of 26 September 2026.

| Basis | Routes |
|---|---|
| Listed on [accra.cool](https://accra.cool/trotro) | Trotro: Circle to Madina, Circle to Kaneshie, Kaneshie to Kasoa, Achimota to Lapaz, Adenta to Madina, Tema Station to Adenta, Tudu to Spintex, Tema to Madina |
| Older fares on [accratrotro.com](https://accratrotro.com/fares/), converted with the 8% table on the same page | Trotro: Circle to Adenta, Circle to Amasaman, Circle to Kasoa, 37 to Madina |
| Mentioned in press reports, not an official list | Bus: Circle to Pokuase, Adenta to Accra Central |
| Estimated, no published fare found | All shared taxis. Trotro: Circle to Legon, Kaneshie to Osu. Bus: Amasaman to Accra Central, Kasoa to Accra Central |

Travel times, peak-hour notes and map coordinates are illustrative.

## Demo delay reports

The delay reports by "Efua" are illustrative demo data, not real traffic. The seed dates them 5 to 150 minutes before the moment it runs, and the website marks a route as delayed only while its newest report is under 3 hours old. Run `npm run seed` shortly before a demonstration, or every demo report will look old.

Each run deletes all reports logged by the demo commuter account and adds the ten demo reports again. Reports from other accounts stay.

## AI accountability and attribution log

| AI tool | Task | What the student modified or verified |
|---|---|---|
| Claude Code (Claude Opus 5.5) | Planned the database schema, API and deployment | Reviewed and approved the plan. Changed the Node version setting from a fixed version in `render.yaml` to `engines` in `package.json` |
| Claude Code (Claude Opus 5.5) | Wrote the backend skeleton, migration, seed data and tests | _Student to fill in_ |
| Claude Code (Claude Opus 5.5) | Wrote profile editing, saved routes, the contributor's own route list and their tests | _Student to fill in_ |
| Claude Code (Claude Opus 5.5) | Wrote route contributions, delay reports, the guide and bookmark endpoints, all admin endpoints and their tests | _Student to fill in_ |

The session-by-session record is in [AI_LOG.md](AI_LOG.md).

### Personal reflection

> **TODO (student):** write 2 to 3 sentences, in your own words, about a bug or design choice you resolved yourself.
