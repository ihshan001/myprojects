# Session write-confirmation marker

> This file was created by the AI agent session on **2026-11-23 (Asia/Colombo)**,
> inside the project folder `C:\xampp\htdocs\queuepilot`, specifically so you can
> confirm that changes made during the session are really persisted to disk.

If you are reading this file, the session's writes **are** landing in your
project folder (not in a throwaway sandbox). Everything listed below was
written directly to `C:\xampp\htdocs\queuepilot`.

---

## What the session did (in order)

### 1. Read the project
- Read `README.md`, `scenarios.md`, and every file under `docs/`.

### 2. Completed the MySQL migration (the app had never run against MySQL before)
`tools/migrate.php` and `database/install.sql` were failing on a real MySQL
server. The fixes were made to the **migration source files**, then
`install.sql` was regenerated with `tools/build-install-sql.php`.

**Files edited in `database/migrations/`:**

| File | Change |
|---|---|
| `0002_delays_and_online_booking.mysql.sql` | Was a null-byte placeholder (all 0x00). Reconstructed: `delay_minutes`, `delay_note`, `allow_online_booking`. |
| `0006_email_verification.mysql.sql` | `id` / `user_id` → `INT UNSIGNED` (was `BIGINT UNSIGNED`). |
| `0006_feature_gate.mysql.sql` | `id` / `clinic_id` → `INT UNSIGNED` (was `INTEGER`). |
| `0008_breaks.mysql.sql` | All `BIGINT UNSIGNED` → `INT UNSIGNED`. |
| `0009_priority_rules.mysql.sql` | `priority_rule_id INTEGER` → `INT UNSIGNED`. |
| `0013_branch_grants.mysql.sql` | `INTEGER` → `INT UNSIGNED`. |
| `0014_visit_feedback.mysql.sql` | FK columns `INTEGER` → `INT UNSIGNED`. |
| `0015_session_start.mysql.sql` | `started_at TEXT` → `DATETIME`; `started_by INTEGER` → `INT UNSIGNED`. |
| `0016_clinic_templates.mysql.sql` | `template TEXT` → `VARCHAR(64)`; id/FK columns → `INT UNSIGNED`. |
| `0017_offline_writes.mysql.sql` | id/FK columns `INTEGER` → `INT UNSIGNED`. |
| `0018_doctor_queue_prefix.mysql.sql` | Was a null-byte placeholder. Reconstructed: `queue_prefix VARCHAR(8)`. |
| `0019_notification_logs.mysql.sql` | `id` / `clinic_id` → `INT UNSIGNED` (kept `notification_id` `BIGINT`). |
| `0020_subscription_payments.mysql.sql` | `BIGINT UNSIGNED` → `INT UNSIGNED`. |
| `0021_public_display_keys.mysql.sql` | `BIGINT UNSIGNED` → `INT UNSIGNED`. |
| `0022_clinic_integrations.mysql.sql` | `BIGINT UNSIGNED` → `INT UNSIGNED`. |
| `0023_priority_rule_order_vitals.mysql.sql` | `BIGINT UNSIGNED` → `INT UNSIGNED`. |
| `0024_clinic_approval.mysql.sql` | `approved_by INTEGER` → `INT UNSIGNED`. |
| `0026_welcome_and_closure.mysql.sql` | `purge_approved_by INTEGER` → `INT UNSIGNED`. |
| `0027_billing_identity.mysql.sql` | Was a null-byte placeholder. Reconstructed: `tax_id`, `billing_email`, `po_number`. |

**Regenerated:** `database/install.sql` (now ~84 KB, correct MySQL types).

### 3. Fixed the `.htaccess` (root) for the `/app` route
The clinic dashboard route `/app` collided with the `app/` source directory in
the htdocs layout (Apache redirected `/app` → `/app/` → 404). Added a rewrite
so `/app` reaches the front controller, while files inside `app/` stay protected.

**File edited:** `.htaccess` (repo root).

### 4. Imported the database and seeded demo data
- Dropped and recreated the `queuepilot` database.
- Imported `database/install.sql` → **52 tables + 1 view, 4 plans, 31 migrations**.
- Ran `tools/seed.php` → demo clinics + platform admin.

---

## Current state of the install

| Item | Value |
|---|---|
| App URL (Apache, port 8080) | `http://localhost:8080/queuepilot/` |
| Database | MySQL (MariaDB 10.4), `queuepilot`, 52 tables + 1 view |
| `healthcheck.php` | **All good** |
| `install.sql` | Rebuilt and import-verified |

**Demo accounts:**

| Role | Email | Password |
|---|---|---|
| Platform owner | `owner@queuepilot.app` | `QueuePilot#2026` |
| Clinic admin (Serenity) | `admin@serenity.lk` | `Serenity#2026` |
| Receptionist | `reception@serenity.lk` | `Reception#2026` |
| Doctor | `amara@serenity.lk` | `Doctor#2026` |
| Second clinic | `admin@lakeview.lk` | `Lakeview#2026` |
| Suspended clinic | `admin@coastal.lk` | `Coastal#2026` |
| New clinic (approved in session) | `admin@kandyfamily.lk` | `Kandy#2026Test` |

**Clinics in the database:** Serenity (active), Lakeview (active), Coastal
(suspended), Demo Test Clinic (active), Kandy Family Clinic (active).

---

## What was NOT changed

- No application PHP code (`app/`, `public/index.php`, `routes/`) was modified.
- `.env` was left as-is (it already pointed at MySQL on `127.0.0.1` and
  `APP_URL=http://localhost:8080/queuepilot`).
- `.env.example`, `.env.xampp.example`, and the docs (other than this file)
  were not touched.

---

*Marker file — safe to delete once you have confirmed the writes persist.*
