# Warehouse Management System

A small warehouse management application: a 5×5 floor (A1 is the transfer point, 24 storage
locations), one shuttle, and three roles. Technicians load and unload pallets, auditors inspect
occupancy and history, and admins do everything, including user management.

- **UI (this repo):** React 19 + TypeScript + Vite, MUI, TanStack Query, Recharts, Playwright — https://github.com/SHIVAM3263/wms-ui
- **API:** Django 5.2 + Django REST Framework — https://github.com/SHIVAM3263/wms-api ([setup README](https://github.com/SHIVAM3263/wms-api/blob/ce7d4aa6fdea40c4ecd9d18fc60727b0a1922298/README.md))
- **Hosted:** UI https://wms-ui-4k39.onrender.com · API https://wms-api-435m.onrender.com · Login https://wms-ui-4k39.onrender.com/login
- **Docs:** [DESIGN.md](DESIGN.md) (decisions, data model, history definition) · [AI_USAGE.md](AI_USAGE.md)

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. The hosted passwords are supplied
in the submission form only.

## Features

| Area | What it does | Roles |
|---|---|---|
| Warehouse map | All 25 cells with labels and a legend. Green = free, red = occupied, and every cell also shows a text label and icon. A1 is dashed blue. Select a cell for pallet details. Polls every 3 s. | all |
| Load | Dialog: pallet number, barcode, product, quantity, destination (free locations only). Validated in the UI and again in the API. | technician, admin |
| Unload | From a selected occupied cell, with confirmation. The pallet returns to A1 and leaves stock. Refused if the location changed since you looked. | technician, admin |
| Shuttle | Identifier, status and battery from the database, plus last operation and operations today. | all |
| Dashboard | Occupied/free counts, 7-day stacked chart with a data table, occupancy per column, products, a searchable stock list, movement log. | auditor, admin |
| Users | Create users, assign technician/auditor, reset passwords, remove or restore access. | admin |

Access rules are enforced by the API. The UI only hides what a role can't use.

## Runtimes

- **Node.js 22** (≥ 20.19 or ≥ 22.12, as required by Vite 8); tested on 22.22. See `.nvmrc`.
- **Python 3.12** for the API (see the API README).

## Run locally

Start the API first (full details in the [API README](https://github.com/SHIVAM3263/wms-api/blob/ce7d4aa6fdea40c4ecd9d18fc60727b0a1922298/README.md)):

```bash
# in the API repo
python3.12 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export EVAL_ADMIN_USERNAME=demo_admin EVAL_ADMIN_PASSWORD='<choose>' \
       EVAL_AUDITOR_USERNAME=demo_auditor EVAL_AUDITOR_PASSWORD='<choose>' \
       EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD='<choose>'
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

Then the UI:

```bash
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=5173 npm start
```

Open http://127.0.0.1:5173 and sign in with one of the demo accounts.

### Environment variables (UI)

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | `http://127.0.0.1:8000` | API origin. All three are accepted, first match wins in that order. Baked in at build time for hosted builds. |
| `HOST`, `PORT` | `127.0.0.1`, `5173` | Dev server address (`strictPort`). |
| `UI_BASE_URL` / `BASE_URL` | `http://127.0.0.1:5173` | Playwright target. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | `test-results/results.json` | Full JSON report path. |
| `EVAL_*_USERNAME`, `EVAL_*_PASSWORD` | — | Demo credentials used by the tests. These are never written in test code. |

`.env.example` lists them with placeholders.

## Testing

**Command:** `npm test` (= `playwright test`, non-interactive, Chromium only).

Prerequisites: the API and UI are running, `seed_demo` has been run with the same `EVAL_*` values,
and those values (plus `API_BASE_URL` and `UI_BASE_URL`) are exported in the shell.
`npx playwright install chromium` installs the browser. Playwright does not start any server.

```bash
export API_BASE_URL=http://127.0.0.1:8000 UI_BASE_URL=http://127.0.0.1:5173
export EVAL_ADMIN_USERNAME=... EVAL_ADMIN_PASSWORD=...   # all six EVAL_* values
PLAYWRIGHT_JSON_OUTPUT_FILE=test-results/results.json npm test
```

Reporters: `list` (console), `json` (full report, all tests), and `html` (`playwright-report/`).

### Approach

- **Real integration.** Every test drives the running UI against the running API and database, with no mocks. Outcomes are checked in the UI *and* against the API's state.
- **Data preparation.** Tests never assume a specific seeded location. They query the API for free locations at run time and create uniquely named pallets (`E2E-<time>-<n>`) and users (`e2e_<time>…`). A fixture unloads every pallet a test created, so the warehouse returns to its seeded state and the suite can be re-run without a reset. A global setup fails fast if the API is down, a demo login fails, or fewer than 3 locations are free.
- **"Another session"** is simulated with a separate API client authenticated as another user, acting while the page is open.
- **Serial (`workers: 1`)**, because all tests share one 24-slot warehouse.

| Spec | Covers |
|---|---|
| `auth` | Redirect to sign-in, wrong password, sign-in form for each role, role-specific navigation, sign-out revokes the token server-side |
| `map` | 25 cells, legend, A1, each cell's state matches the API in text and attributes, summary counts, pallet details panel |
| `operations` | Load → unload round trip (UI and API state), client-side validation sends no request, duplicate pallet number (409) shown in the dialog, destination taken by another session while the dialog is open, unload from a stale view refused |
| `live-updates` | An open auditor map shows another session's load and unload within 5 s without reloading |
| `permissions` | Auditor read-only UI **and** API 403 on load/unload, technician/auditor blocked from dashboard/users in UI and API, unauthenticated/forged tokens get 401 |
| `dashboard` | Counts, 7 chart days, history table equals the API, today is live, stock table, values update after an operation |
| `shuttle` | All three roles see identifier/status/battery from the DB |
| `users` | Create technician → can sign in and load, role change takes effect, reset password + remove access revoke existing sessions and logins, admin rows protected |
| `mobile` (Pixel 7 Chromium) | No horizontal overflow, touch-sized cells, menu navigation, full-screen Load dialog |

### Recorded results

Run on 2026-11-30 against a fresh SQLite database (`migrate` → `seed_demo` → servers → `npm test`),
then run a second time without resetting:

| Run | Result | Duration |
|---|---|---|
| 1 (fresh DB) | **27 passed**, 0 failed, 0 skipped | 54 s |
| 2 (same DB, repeat) | **27 passed**, 0 failed, 0 skipped | 55 s |

The JSON report from run 2 is committed at [`docs/playwright-results.json`](docs/playwright-results.json).
During development one test failed on its first run because of an incorrect assertion in the
test, not an app defect. Details are in [AI_USAGE.md](AI_USAGE.md).

API tests: `python manage.py test` in the API repo gives **31 passed** on SQLite and on PostgreSQL 16.

### Known gaps in testing

- There is no true parallel-request race test through the UI. Races are covered by DB constraints and an API unit test that simulates a lost race.
- Token expiry and the login throttle are tested at API level only.
- The shuttle "not idle" pause is tested at API level only, because the UI has no control to change shuttle status.
- Tests are Chromium only (desktop and Pixel 7 emulation).

## Deployment

- **API:** Render free web service (`render.yaml`, `build.sh` migrates and seeds), with PostgreSQL on Neon's free tier.
- **UI:** Render free static site (`render.yaml`, SPA rewrite to `index.html`). `VITE_API_BASE_URL` is set to the API's HTTPS URL at build time. `public/_redirects` also supports Netlify and Cloudflare Pages.

## Known limitations

- **Free-tier cold start:** the hosted API sleeps after ~15 min idle, so the first request can take up to about a minute. The UI shows a loading state, and polling resumes once the API is up.
- **Polling, not push:** updates appear within ~3 s while the tab is visible. Polling pauses in background tabs and refreshes immediately on focus.
- The **login throttle** uses a per-process memory cache, so with 2 gunicorn workers the effective limit is per worker.
- The **token is stored in `localStorage`**, which is simpler than cookies with CSRF but readable by any XSS on the origin. Tokens are hashed in the DB and expire after 12 h. There is no "change my own password" screen; admins reset passwords.
- The **shuttle status/battery** are static DB values (editable via Django admin at `/admin/`). Operations are refused while the shuttle is not `idle`.
- **Sample history** for past days is synthetic but consistent with the seeded movement log (see DESIGN.md).
