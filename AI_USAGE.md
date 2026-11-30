# AI usage

## Tools

- **Claude Code** (Anthropic, model Claude Opus 5.5) running in VS Code, with terminal access to my
  machine. It wrote most of the code, tests, configuration and documentation in both repositories,
  and ran the commands described below.

## What it was used for

| Task | AI role |
|---|---|
| Turning the brief into a specification (roles, A1 semantics, validation rules, history definition) | Proposed, then implemented as written in DESIGN.md |
| Django API: models, constraints, services, permissions, token auth, seed/reset commands | Generated |
| API test suite (31 tests) | Generated and run |
| React UI: map, dialogs, dashboard, users, layout | Generated |
| Playwright suite, fixtures and config | Generated and run |
| Deployment config (`render.yaml`, `build.sh`) and docs | Generated |

## How outputs were checked

Verification actually performed during development:

1. `python manage.py test`: 31 API tests, run on SQLite and on **PostgreSQL 16** (Docker), to confirm
   that the partial unique constraints, the data migration and `select_for_update` work on the hosted
   database engine.
2. `seed_demo` run twice in a row to confirm that no duplicate accounts are created and that existing stock
   is left alone.
3. `tsc -b` and `vite build` with no type errors.
4. Full evaluator-style rehearsal: fresh SQLite at `SQLITE_PATH` → `migrate` → `seed_demo` → `runserver`
   + `npm start` with `HOST`/`PORT` → `npm test` with `PLAYWRIGHT_JSON_OUTPUT_FILE`. **27/27 passed,
   twice in a row on the same database**, and the API reported the original 15 occupied / 9 free afterwards,
   which confirms the test cleanup works.
5. Checked that the JSON report contains every test (expected 27, unexpected 0, skipped 0) and contains no
   passwords.
6. Screenshots of the map, dashboard, users page and Load dialog at desktop (1366 px) and phone (390 px)
   widths, reviewed by eye.
7. Ran the chart's two colours through a colour-vision-deficiency palette checker.

## Concrete corrections during development

- **Login throttle broke the API tests.** The `30/min` login throttle (shared local-memory cache)
  started returning `429` partway through the test run. Fix: clear the cache in test `setUp`, and add an
  explicit test that the throttle triggers. For the Playwright run I reduced logins by logging in once
  per role per worker, and `evaluation.json` raises the rate to `120/min`.
- **Wrong assumption in a Playwright test.** The "destination taken by another session" test expected
  the error "Choose a destination.", but the app (correctly) showed "E1 is no longer free. Choose another
  location." The assertion was fixed, and the test now also checks that no load request was sent.
- **Dependency conflict.** `@vitejs/plugin-react@6` requires Vite 8, but Vite 6 had been pinned. Upgraded to
  Vite 8 and documented the Node ≥ 20.19 / 22.12 requirement.
- **Chart colours failed colour-blind checks.** Standard red/green failed deuteranopia separation
  (ΔE 3.1). The chart now uses dark red against light green (deutan ΔE 25.8), with value labels on every
  segment and a data table beneath it. The map keeps the brief's green/red but always adds text and icons.
- **Shared-token pitfall avoided.** DRF's built-in token is one per user, so signing out in one tab would
  have signed that user out everywhere. Replaced it with a multi-session, hashed, expiring `AuthToken`
  model.
- **Stale-unload safeguard.** The Unload dialog holds a snapshot of the pallet the user clicked rather than
  the live polled value. Otherwise the server-side `pallet_id` check would have been bypassed by the next
  poll.

## Remaining uncertainty

- The hosted deployment (Render + Neon) is configured but was not exercised during this session.
  Free-tier cold starts and Render's build environment are the main risks.
- The evaluator's exact environment (for example, whether `LOGIN_THROTTLE_RATE` from `evaluation.json` is
  applied) is assumed from the brief. The suite makes about 20 logins, which fits under the default
  `30/min` as well.
- No load testing. Concurrency safety rests on DB constraints plus row locking, verified by unit tests
  rather than real parallel traffic.

## My own review

I used Claude Code as the primary implementer: from the brief, it drafted the specification, code,
tests and documentation under my supervision.

I verified the result myself by running the API and UI locally from a fresh database and manually
testing every workflow for all three roles against DESIGN.md:

- **Technician:** loading and unloading pallets.
- **Auditor:** read-only access and the dashboard.
- **Admin:** user management.

I checked that each behaved correctly and matched the documented design, and I ran the Playwright
and API test suites myself.
