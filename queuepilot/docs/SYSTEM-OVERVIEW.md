# QueuePilot — System Overview & Reference

QueuePilot is a multi-tenant (multi-clinic) SaaS queue and appointment management system built with PHP (8.1+), PDO (MySQL/MariaDB or SQLite), and pre-compiled Tailwind CSS.

---

## 1. Setup & Running Locally (XAMPP)

1. **Start Services**: Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. **Database Import (phpMyAdmin)**:
   - Create a database named `queuepilot` (`utf8mb4_general_ci`).
   - Import **`database/install.sql`** (creates all 52 tables, seeds the 4 subscription plans, and records all 31 migrations).
   - *Do not* import `database/schema/mysql.sql` alone (it only has 16 base tables).
3. **Environment (`.env`)**:
   - Set `APP_URL` to match your exact browser URL without a trailing slash (e.g., `http://localhost/queuepilot` or `http://localhost:8080/queuepilot`).
   - `DB_DRIVER=mysql`, `DB_DATABASE=queuepilot`, `DB_USERNAME=root`, `DB_PASSWORD=` (for default XAMPP).
   - `MAIL_TRANSPORT=log` writes all outgoing emails (verification links, welcome emails, invoices) to `storage/logs/mail.log`.
   - `SECURITY_REQUIRE_2FA_SUPER=false` disables mandatory 2FA for the platform owner locally (set to `true` in production).
4. **Create Platform Owner / Demo Data**:
   ```cmd
   cd C:\xampp\htdocs\queuepilot
   C:\xampp\php\php.exe tools\make-admin.php --email=you@example.com --name="Your Name"
   ```
   Optional demo data (3 sample clinics + logins):
   ```cmd
   C:\xampp\php\php.exe tools\seed.php
   ```
5. **Health Check**:
   ```cmd
   C:\xampp\php\php.exe tools\healthcheck.php
   ```
   Also verify `http://localhost/queuepilot/.env` returns **404** (if it downloads, enable `AllowOverride All` and `mod_rewrite` in Apache).

---

## 2. Complete URL Reference

*(Prefix all paths with your `APP_URL`, e.g. `http://localhost/queuepilot`.)*

### Public & Marketing
| Purpose | URL |
|---|---|
| Main Landing Page | `/` |
| Features & Pricing | `/features`, `/pricing` |
| Clinic Registration | `/register` |
| Demo Queue Board | `/demo/board` |
| Legal (Privacy, Terms, DPA) | `/privacy`, `/terms`, `/dpa` |

### Clinic Onboarding & Auth
| Purpose | URL |
|---|---|
| Staff / Clinic Login | `/login` |
| Email Verification | `/verify-email/{token}` |
| Welcome / Set Password (after approval) | `/welcome/{token}` |
| Staff Invite Acceptance | `/invite/{token}` |
| Password Reset | `/forgot-password`, `/reset-password/{token}` |
| Getting Started Checklist | `/getting-started` |
| Profile, Password & 2FA | `/settings/profile`, `/settings/password`, `/settings/security` |

### Clinic Operations (Staff, Reception, Doctors)
| Purpose | URL |
|---|---|
| Reception / Clinic Dashboard | `/app` |
| Issue New Token | `/queue/new` |
| Queue Board & Actions | `/queue`, `/queue/scan`, `/queue/entry` |
| Thermal Slip & QR | `/queue/{id}/slip`, `/queue/{id}/qr.png` |
| Doctor Workspace | `/doctor`, `/doctor/schedule`, `/doctor/patients`, `/doctor/profile` |
| Patients & Appointments | `/patients`, `/appointments` |
| Doctors, Rooms & Departments | `/doctors`, `/rooms`, `/departments` |
| Operating Calendar & Breaks | `/calendar`, `/breaks` |
| Queue Config, Priority Rules & Workflows | `/queues/config`, `/queues/priority-rules`, `/queues/workflows`, `/queues/appointment-policies` |
| Reports, Audit & Incidents | `/reports`, `/audit`, `/incidents` |
| Clinic Settings, Displays, Staff, Billing | `/settings`, `/settings/displays`, `/settings/templates`, `/settings/integrations`, `/settings/offline`, `/settings/branches`, `/settings/export`, `/billing` |

### Patient-Facing Screens (No Login Required)
| Purpose | URL |
|---|---|
| Waiting-Room TV / Public Board | `/board/{key}` |
| Live Screen & Position Check | `/live/{key}`, `/board/{key}/position` |
| Patient Token Tracking (from receipt/QR) | `/t/{token}` |
| Waiting-Room Self-Service Kiosk | `/kiosk/{key}` |
| Online Appointment Booking | `/book/{slug}` |
| Patient Appointment Self-Service | `/a/{token}` |

### Platform Owner (Super Admin)
| Purpose | URL |
|---|---|
| Platform Owner Login (isolated) | `/platform-admin/login` |
| Platform Console | `/admin` |
| Clinic Approvals & Management | `/admin/clinics` |
| Billing & Payment Verification | `/admin/billing` |
| Subscription Plans | `/admin/plans` |
| Per-Clinic Feature Flags | `/admin/features` |
| Multi-Branch Organisations | `/admin/organisations` |
| Platform Support Tickets | `/admin/support` |
| System Health Monitor | `/admin/monitor` |

---

## 3. Clinic Features

- **Queue & Session Control**: Doctors must start a session before patients can be called. Supports Call, Skip, No-show, Cancel, Requeue, and concurrency-safe updates across devices.
- **Breaks & Delays**: Staff can pause queues for breaks (blocking new tokens/calls while allowing active consultations to finish) and broadcast delay notices.
- **Priority Rules & Workflows**: Configurable ranked priority rules (`queue.priority`) and multi-step service workflows per clinic.
- **Doctors, Rooms & Departments**: Manage consulting rooms, doctor profiles/schedules, leave days, and department-level display keys.
- **Appointments & Online Booking**: Book, check in, reschedule, or cancel appointments; optional public booking at `/book/{slug}` and per-service appointment policies.
- **Patient Tracking & Kiosk**: Printed/QR token slips link patients to `/t/{token}` to track their live position, cancel, reschedule, or rate their visit; optional self-service kiosk at `/kiosk/{key}`.
- **Offline Resilience**: Reserve offline ticket blocks (`/settings/offline`) and sync when connectivity returns.
- **Multi-Language**: English (`en`), Sinhala (`si`), and Tamil (`ta`) support.
- **Billing & Subscriptions**: View plans, download printable invoices (`/billing/invoices/{id}`), and submit bank-transfer payment claims.
- **Data Portability & Audit**: Full clinic data export (`/settings/export`) and append-only audit logs (`/audit`).

---

## 4. Roles & Permissions

Defined in `app/Core/Auth.php` (`Auth::matrix()`):

| Role | Who It's For | What They Can Do |
|---|---|---|
| **`super_admin`** | Platform Owner | Full platform control (`*`): approve/suspend/reinstate clinics, verify billing claims, manage plans & feature flags, manage organisations, view system health & support tickets. Signs in at `/platform-admin/login`. |
| **`clinic_admin`** | Clinic Owner / Manager | Full clinic control: manage clinic settings, hours, displays, templates, integrations, billing, staff invites, branches, doctors, rooms, departments, priority rules, workflows, queue operations, patients, appointments, reports, audit logs, and support tickets. |
| **`receptionist`** | Front-Desk Staff | Day-to-day desk operations: issue tokens (`/queue/new`), operate the queue (Call, Skip, No-show, Cancel, Requeue), manage patients & appointments (including cancel-day), view operational reports (`/reports`), and create support tickets. *Cannot* override clinical priority (`queue.priority`) or change clinic/staff/billing settings. |
| **`doctor`** | Consulting Doctor | Dedicated doctor workspace (`/doctor`): view today's patients, call/consult patients, set clinical priority (`queue.priority`), cancel their own day's appointments, view their own reports/patients, and create support tickets. *Cannot* issue new tokens or manage other doctors/clinic settings. |

---

## 4. How Multi-Clinic SaaS Works

### Tenant Isolation (`app/Core/Tenant.php`)
- **Single-Host (Local XAMPP / no `APP_DOMAIN`)**: Both public patient pages (`siteUrl`) and staff/admin pages (`opsUrl`) share `APP_URL`. Tenancy is resolved from the authenticated user's `clinic_id` or the URL's display/kiosk/booking key.
- **Subdomain Mode (Production with `APP_DOMAIN`, e.g. `queue.lk`)**:
  - **Root (`queue.lk`)**: Marketing site, `/register`, and `/platform-admin/login`.
  - **Site (`<slug>.queue.lk`)**: Public patient-facing pages (`/board/{key}`, `/t/{token}`, `/book/{slug}`).
  - **Ops (`<ops_slug>.queue.lk`)**: Unguessable staff/admin backend (`/login`, `/app`, `/doctor`, `/settings`).

### Clinic Registration & Lifecycle
1. **Signup (`/register`)**: Creates the clinic in `billing_status = 'pending'`, sends an email verification link (`/verify-email/{token}`), and lands the owner on `/getting-started`.
2. **Approval**: An unapproved clinic cannot issue live tokens until the Platform Owner approves it or grants a 14-day trial.
3. **Welcome Email**: Upon approval, `WelcomeService` sends:
   - The one-time password-setup link (`/welcome/{token}`)
   - The staff sign-in URL (`<opsUrl>/login`)
   - The waiting-room patient screen URL (`<siteUrl>/board/{key}`)
4. **Suspension & Closure**:
   - Lapsed/suspended clinics are redirected to `/billing?suspended=1` and blocked from queue operations.
   - Clinics closing their account (`/settings/closure`) enter a 90-day retention window before purge approval.

---

## 5. Platform Owner Control (`/admin`)

The Platform Owner (`super_admin`) operates outside any clinic context via `/platform-admin/login`:
- **Approve / Trial / Decline Clinics (`/admin/clinics`)**: Review pending signups, grant 14-day trials, approve, suspend, reinstate, resend welcome links, or approve data purges.
- **Billing Verification (`/admin/billing`)**: Verify or reject bank-transfer payment claims submitted by clinics.
- **Plans & Feature Gates (`/admin/plans`, `/admin/features`)**: Configure subscription tiers and override features per clinic.
- **Organisations (`/admin/organisations`)**: Group multiple clinics/branches under one organisation.
- **Support & Monitoring (`/admin/support`, `/admin/monitor`)**: Manage clinic support tickets and view system-wide health checks and alerts.
