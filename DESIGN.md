# Design

## 1. Interpretation of the brief

- The floor is fixed: 25 locations A1–E5. **A1 is never storage.** It is a transient point that no
  pallet ever rests on, so it has no occupancy state. The other 24 hold at most one pallet each.
- **Load** = palletise at A1 + shuttle transfer to a chosen free storage location, as one
  instantaneous, atomic operation. **Unload** = shuttle returns the pallet from its location to A1,
  and the pallet leaves stock in the same step (no "clear A1" operation).
- There is **one shuttle** (`SH-01`). Its status and battery are stored values and are not simulated.
  I treat its status as a precondition: operations run only while it is `idle`. Because operations
  finish instantly, it stays idle in normal use.
- Roles are exclusive: one role per user. *Admin ⊇ technician + auditor + user management.*
  The auditor is read-only everywhere.

## 2. Architecture

```
Browser (React SPA) --HTTPS, Authorization: Token--> Django REST API --ORM--> SQLite (local) / PostgreSQL (hosted)
     polls GET /api/warehouse/ every 3 s                     |
                                                   services.py: load/unload in one transaction
```

- **UI:** Vite + React + TypeScript, MUI components, TanStack Query for fetching, caching and polling,
  React Router. `src/api` (typed client and hooks), `src/auth` (session and role helpers),
  `src/components` (grid, panel, dialogs, chart), `src/pages`.
- **API:** two apps. `accounts` holds the user, tokens, permissions and user admin. `warehouse` holds the
  locations, pallets, movements, shuttle, snapshots, the `services.py` business logic and the seed commands.
  Views are thin. All stock changes go through `services.load_pallet` / `services.unload_pallet`.

## 3. Data model

| Model | Key fields | Notes |
|---|---|---|
| `User` (custom `AbstractUser`) | `role` ∈ admin/auditor/technician, `is_active` | Removing access = `is_active=False`. The account and its history are kept. |
| `AuthToken` | `digest` (SHA-256 of key), `user`, `created` | Several per user (one per browser session), expire after 12 h. |
| `Location` | `code`, `column`, `row`, `kind` (transfer/storage) | 25 rows created by a data migration. |
| `Pallet` | `pallet_number`, `barcode`, `product_name`, `quantity`, `location`, `status` (in_stock/unloaded), `loaded_at/by`, `unloaded_at/by` | Unloaded pallets are kept as an audit record. |
| `Movement` | `kind` (load/unload), `pallet`, `location`, `shuttle`, `performed_by(+username)`, `occupied_after`, `created_at` | Append-only operation log. |
| `Shuttle` | `identifier`, `status`, `battery_percent` (≤100), `last_operation_at` | |
| `OccupancySnapshot` | `date` (unique), `occupied`, `free`, `source` (recorded/sample) | End-of-day occupancy. |

**Invariants are database constraints**, so they hold even under concurrent requests or direct DB edits:
- `one_pallet_per_location`: unique `location` where `status='in_stock'`
- `unique_in_stock_pallet_number` and `unique_in_stock_barcode`: partial unique indexes
- `quantity > 0`, `battery_percent ≤ 100`

The uniqueness is **partial** (in-stock only), so a pallet number or barcode can be loaded again
after it has left the warehouse, while its earlier record remains for audit.

## 4. Permissions

| Capability | Admin | Auditor | Technician |
|---|:-:|:-:|:-:|
| Sign in; view map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | ✗ | ✓ |
| Dashboard, movement log | ✓ | ✓ | ✗ |
| User admin | ✓ | ✗ | ✗ |

Enforced by DRF permission classes in `accounts/permissions.py` on every endpoint (403). The UI
mirrors them in `src/auth/roles.ts`: it hides buttons and nav links, and a direct URL shows a "no
access" page. **User admin rules:** admins can assign only *technician* or *auditor*. Admin accounts come
from `seed_demo` / `createsuperuser` and cannot be modified through the app. This prevents an
admin from demoting or locking out themselves or the last admin. A role change, deactivation or
password reset **deletes that user's tokens**, so the change applies on their next request rather
than when the token expires.

## 5. Validation and failure handling

| Field | Rule (UI pre-check, API authoritative) |
|---|---|
| Pallet number | trimmed, **upper-cased**, `[A-Z0-9][A-Z0-9_-]{0,31}`, unique among in-stock |
| Barcode | trimmed, upper-cased, `[A-Z0-9-]{4,64}`, unique among in-stock |
| Product name | whitespace collapsed, 1–120 chars, no control characters |
| Quantity | integer 1–100,000 (booleans, decimals and strings rejected) |
| Destination | existing storage location (not A1), currently free |
| Passwords | 12–128 chars, no whitespace, plus Django's common/numeric/similarity validators |

Failure cases and how the app behaves:

- **Location occupied, duplicate pallet or barcode** → `409` with the field named. The dialog stays open
  with the message on the field, and the map refreshes.
- **Destination taken by another session while the Load dialog is open:** the dialog shows a
  warning from the next poll and blocks submit. If the request still races, the API returns `409`.
- **Stale unload:** the UI sends the `pallet_id` the user saw when they clicked Unload (a snapshot, not
  the live value). If the location now holds a different pallet, the API refuses with `409` instead of
  unloading something the user never reviewed. Unloading an already-empty location also returns `409`.
- **Concurrency:** each operation is one transaction. It locks the shuttle row (`SELECT … FOR UPDATE` on
  PostgreSQL), which serialises operations the way a single shuttle would. SQLite has no row locks, so its
  transactions start in `IMMEDIATE` mode: concurrent operations queue for the write lock (20 s timeout)
  instead of deadlocking and failing with HTTP 500.
  If checks still race, the partial unique constraints raise `IntegrityError`, which maps to `409`.
- **Shuttle not idle** → `503` "operations are paused".
- **Session expired or revoked** → `401`. The UI clears the token and shows "session ended" on the sign-in page.
- **Network or API down** → the map keeps the last known state with a "live updates interrupted" warning.
- **Login:** one generic error for a bad password and for a deactivated account (no user enumeration),
  throttled per IP.

## 6. Live updates

The UI polls `GET /api/warehouse/` every **3 s** (`POLL_INTERVAL_MS`). This is below the 5 s requirement
and leaves margin for request time. Polling stops while the tab is hidden and refetches on focus. After
the user's own operation, the affected queries are invalidated immediately. The dashboard and
movement log poll every 5 s. I chose polling over WebSockets because it needs no extra infrastructure
on free hosting and the payload is small (25 cells).

## 7. Historical occupancy chart

**Daily value definition:** for each **UTC calendar day**, the number of occupied (and free)
storage locations **at the end of that day**, i.e. after the last load/unload of that day.
Occupied + free = 24 every day.

How it is produced (`warehouse/views.py: occupancy_history`):

1. After every load or unload, `services.record_snapshot` upserts that day's `OccupancySnapshot`
   with the current counts (`source = recorded`). The last operation of the day therefore leaves
   the end-of-day value. This needs no scheduler.
2. The chart shows the last 7 days (today and the 6 previous days):
   - **today** = live current occupancy (`live`, labelled "Today")
   - a past day with a snapshot = that value (`recorded`, or `sample` for seeded data)
   - a past day without a snapshot had no operations, so its value is **carried forward** from the
     previous day (`carried_forward`)
3. **Sample data:** `seed_demo` creates 19 synthetic pallet records with load/unload times spread over
   the previous 10 days and writes the matching movement log. The `sample` snapshots for those days are
   **computed from that same synthetic log**, so the history, the movement log and the current stock
   agree: yesterday's sample value equals today's starting stock (15 occupied). Seeding is
   deterministic relative to the seed date. Sample rows never overwrite recorded rows.

The table under the chart shows each day's numbers and source, so the chart does not rely on colour
alone. It is also the accessible alternative to the chart.

## 8. Demo data and setup

- `migrate` creates the structural data: locations and shuttle.
- `seed_demo` is idempotent. Demo users are created or updated from `EVAL_*`. Stock and history are seeded
  only into a warehouse with no pallet records, and other users and data are never touched.
- `reset_demo_data --database-file <path>` is the only destructive command. It is SQLite-only and the path
  must match the configured database.

## 9. Trade-offs

- **Token in localStorage + Authorization header** vs. httpOnly cookie sessions: the token approach
  avoids cross-site cookie and CSRF configuration between two free-hosting domains. The cost is XSS
  exposure, mitigated by hashed, expiring, revocable tokens and by React's escaping.
- **Polling** vs. push: simple and reliable, at the cost of slight latency and some constant requests.
- **Keeping unloaded pallets** (status) vs. deleting them: this keeps an audit trail. It is the reason
  uniqueness uses partial constraints.
- **Admins not manageable in-app:** simpler and safer, but a second admin needs a shell command.
- **One pallet per storage location, and no partial picks or quantity edits:** this matches the brief.
  Correcting a pallet's data means unloading it and loading it again.

## 10. Deferred work

- WebSocket or SSE push. A shared cache (Redis) so the login throttle is shared across workers.
- Self-service password change, account lockout, and an audit log of user-admin actions.
- Editing shuttle status in the UI and simulating battery.
- Pagination for the stock and movement lists (capped at 500 / 200 today).
- Time-zone selection for the history (it is UTC now).
