# RouteWise Commute: Backend

## Project overview

RouteWise Commute is an urban transit guide for Accra. Commuters can look up trotro, shared taxi and bus routes with typical fares, travel times and peak-hour notes. They can also save routes, report delays, and read a safety and etiquette guide. Admins review contributed routes, flag inaccurate reports and manage the guide.

This repository holds the REST API, built with Node.js, Express and PostgreSQL. The website is in [routewise-frontend](https://github.com/23codinggod/routewise-frontend).

## Deployment links

- Backend (Render): https://routewise-backend-esdi.onrender.com (check: [/api/health](https://routewise-backend-esdi.onrender.com/api/health))
- Frontend (GitHub Pages): not deployed yet

Render's free tier sleeps after 15 minutes without visitors, so the first request can take about a minute.

## Login details

- Commuter account: `Username: testuser@example.com | Password: password123`
- Admin account: `Username: admin@example.com | Password: admin12345`

## Feature checklist

Ticked items work in the API. Items still to be built are left unticked.

**1. Commuter accounts and saved routes**
- [x] User registration and login
- [x] Profile with a home/work or campus area (API done; profile page to come)
- [x] Save favourite routes
- [x] Edit profile details

**2. Route and fare directory**
- [x] Browse route entries
- [ ] Contribute route entries
- [x] Search and filter by origin, destination, transit mode or fare range

**3. Live delay reports and commuter education**
- [ ] Log traffic, queue and delay updates on a route
- [ ] View recent status updates
- [ ] Safety and etiquette guide (entries are in the database; endpoints to come)
- [ ] Filter the guide
- [ ] Bookmark guide entries

**4. Admin route verification and analytics**
- [ ] Admin actions restricted to an admin role (role check written and tested; admin endpoints to come)
- [ ] Approve, edit or remove route entries
- [ ] Flag inaccurate reports
- [ ] Manage guide entries
- [ ] Summary statistics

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
| GET `/api/areas` | Anyone | Lists places, with map coordinates where known |
| GET `/api/routes` | Anyone | Lists approved routes. Filters: `origin`, `destination`, `mode`, `minFare`, `maxFare`, `page`, `limit` |
| GET `/api/routes/:id` | Anyone | Returns one approved route |

Logged-in requests send the header `Authorization: Bearer <token>`.

## Where the demo fares come from

Fares were collected in December 2026, after the 8% increase of 26 September 2026.

| Basis | Routes |
|---|---|
| Listed on [accra.cool](https://accra.cool/trotro) | Trotro: Circle to Madina, Circle to Kaneshie, Kaneshie to Kasoa, Achimota to Lapaz, Adenta to Madina, Tema Station to Adenta, Tudu to Spintex, Tema to Madina |
| Older fares on [accratrotro.com](https://accratrotro.com/fares/), converted with the 8% table on the same page | Trotro: Circle to Adenta, Circle to Amasaman, Circle to Kasoa, 37 to Madina |
| Mentioned in press reports, not an official list | Bus: Circle to Pokuase, Adenta to Accra Central |
| Estimated, no published fare found | All shared taxis. Trotro: Circle to Legon, Kaneshie to Osu. Bus: Amasaman to Accra Central, Kasoa to Accra Central |

Travel times, peak-hour notes, map coordinates and the sample delay reports are illustrative.

## AI accountability and attribution log

| AI tool | Task | What the student modified or verified |
|---|---|---|
| Claude Code (Claude Opus 5.5) | Planned the database schema, API and deployment | Reviewed and approved the plan. Changed the Node version setting from a fixed version in `render.yaml` to `engines` in `package.json` |
| Claude Code (Claude Opus 5.5) | Wrote the backend skeleton, migration, seed data and tests | _Student to fill in_ |
| Claude Code (Claude Opus 5.5) | Wrote profile editing, saved routes, the contributor's own route list and their tests | _Student to fill in_ |

The session-by-session record is in [AI_LOG.md](AI_LOG.md).

### Personal reflection

> **TODO (student):** write 2 to 3 sentences, in your own words, about a bug or design choice you resolved yourself.
