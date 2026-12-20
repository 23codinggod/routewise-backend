# AI log

A running record of what AI tools did in this repository.

## Session 1: foundation and backend skeleton (December 2026)

**Tool:** Claude Code (Claude Opus 5.5)

**What Claude did**
- Designed the PostgreSQL schema, the REST API and the folder structure as a plan for approval.
- Looked up published Accra fares, and estimated the fares, times and notes it could not find. The README lists which is which.
- Wrote the Express app, security middleware, migration runner, authentication, area and route endpoints, seed script and tests.
- Wrote `render.yaml`, the README and this log.
- Removed the unused `@neon/config` and `@neon/env` packages.
- Checked the live API. Found that the rate limiter was counting Render's internal proxies and not visitors, because the code trusted one proxy when there are three. Fixed it and added tests.

**What the student decided**
- Set the project rules in advance: Express with `pg` and hand-written SQL, JWT in the `Authorization` header, Neon, Render and GitHub Pages.
- Approved the plan with one change: use `"engines": { "node": "24.x" }` and not a fixed `NODE_VERSION`.
- Created the Render Blueprint and deployed the service.

**Still to be checked by the student**
- The estimated and press-reported fares, against what commuters pay.
- The travel times, peak-hour notes and map coordinates.

## Session 2: profile editing and saved routes (December 2026)

**Tool:** Claude Code (Claude Opus 5.5)

**What Claude did**
- Planned and wrote `PATCH /api/me`, the three saved route endpoints and `GET /api/me/routes`, with tests for each, including requests without a valid login.
- Moved the name rule into `schemas/common.js` so registration and profile editing share it.
- Cleanup pass: made the new tests set up their users with one query, which cut the full test run from about 165 to 71 seconds.

**What the student decided**
- Chose the scope of the session, and reviewed and approved the plan before any code was written.

## Session 3: the remaining endpoints (December 2026)

**Tool:** Claude Code (Claude Opus 5.5)

**What Claude did**
- Planned and wrote the last 18 endpoints of the API design: contributing routes, delay reports, the safety guide, bookmarks, and everything under `/api/admin`, with tests for each.
- Tested that every admin endpoint refuses visitors who are not logged in (401) and commuters (403).
- Suggested showing only the first name of a reporter in public, because a full name next to a route and time would show where someone travels.
- Cleanup pass: moved the repeated test setup into `tests/helpers.js` and simplified one category check.

**What the student decided**
- Chose the scope of the session, and reviewed and approved the plan, including the first-name rule and how each statistic is counted.

## Session 4: demo delay reports (December 2026)

**Tool:** Claude Code (Claude Opus 5.5)

**What Claude did**
- Replaced the demo delay reports with ten that are 5 to 150 minutes old when the seed runs, with some of each type.
- Documented in the README that these reports are invented, and what each run of the seed replaces.

**How it works**
- Each demo report has a `minutesAgo` value. The seed subtracts it from the database's own clock, so the reports are always recent just after it runs. After about 3 hours they count as old, so the seed has to run again before a demonstration.

**What the student decided**
- Asked for the recent demo reports, and for approval before the seed runs on the main database.
