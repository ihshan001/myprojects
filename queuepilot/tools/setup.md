Error: API error (attempt 1): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-7-2010)

Ran list project directory structure
Analyzed XAMPP-QUICKSTART.md:L1-250
Analyzed .env:L1-30
Analyzed web.php:L1-250
Analyzed XAMPP-QUICKSTART.md:L251-495
Analyzed web.php:L251-381

Error: API error (attempt 1): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-19-2010)

Error: API error (attempt 2): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-20-2010)

Error: API error (attempt 3): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-21-2010)

Error: API error (attempt 4): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-22-2010)

Error: API error (attempt 5): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-23-2010)

Error: API error (attempt 6): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-24-2010)

Error: API error (attempt 7): transport error (Unavailable, HTTP 503): No capacity available for model gemini-4-hydrogen-medium on the server: UNAVAILABLE (code 503): No capacity available for model gemini-4-hydrogen-medium on the server (Error ID: 53e248fd-b870-46ed-8af5-88c048f519cf-25-2010)

Analyzed WelcomeService.php:L1-160
Ran search PublicController for registration logic · Exited with code 1
Analyzed WelcomeService.php:L161-263
Analyzed Tenant.php:L1-120
Ran find register and book methods in PublicController
Analyzed PublicController.php:L387-490

Here is everything needed to run **QueuePilot** locally on XAMPP, import the database, and navigate the platform and clinic URLs.

---

### 1. Database Import (phpMyAdmin)

1. Open phpMyAdmin (`http://localhost/phpmyadmin`) and create a new database named **`queuepilot`** (collation `utf8mb4_general_ci`).
2. Select the `queuepilot` database, go to the **Import** tab, and import **one file**:
   - [database/install.sql](file:///c:/xampp/htdocs/queuepilot/database/install.sql)
   - *(Do **not** import [database/schema/mysql.sql](file:///c:/xampp/htdocs/queuepilot/database/schema/mysql.sql) by itself—it only contains 16 base tables. `install.sql` creates all **52 tables**, seeds the 4 subscription plans, and records all 31 migrations.)*

---

### 2. How to Run It on XAMPP

1. **Start Apache and MySQL** in the XAMPP Control Panel.
2. **Check your `.env` URL**:
   - In [.env](file:///c:/xampp/htdocs/queuepilot/.env), `APP_URL` is currently set to `http://localhost:8080/queuepilot`.
   - If your XAMPP Apache runs on the default port `80`, change it to:
     ```ini
     APP_URL=http://localhost/queuepilot
     ```
     *(No trailing slash. `APP_URL` must match the exact host, port, and `/queuepilot` subfolder you open in the browser.)*
   - `MAIL_TRANSPORT=log` is enabled in `.env`, so all outgoing emails (verification links, welcome emails, invoices) are written to [storage/logs/mail.log](file:///c:/xampp/htdocs/queuepilot/storage/logs/mail.log).
3. **Create a Platform Admin** (or seed demo data):
   ```cmd
   cd C:\xampp\htdocs\queuepilot
   C:\xampp\php\php.exe tools\make-admin.php --email=you@example.com --name="Your Name"
   ```
   *(Prints a one-time password. Alternatively, run `C:\xampp\php\php.exe tools\seed.php` to load 3 demo clinics and demo logins—local dev only.)*
4. **Verify setup**:
   - Run `C:\xampp\php\php.exe tools\healthcheck.php` (runs 18 read-only DB/schema checks).
   - Confirm `http://localhost/queuepilot/.env` returns **404** (if it downloads, set `AllowOverride All` and enable `mod_rewrite` in Apache's `httpd.conf`).

For full troubleshooting details, see [docs/XAMPP-QUICKSTART.md](file:///c:/xampp/htdocs/queuepilot/docs/XAMPP-QUICKSTART.md).

---

### 3. Main Landing Page & Platform Owner URLs

Assuming `APP_URL=http://localhost/queuepilot` (adjust `:8080` if using port 8080):

| Purpose | URL |
|---|---|
| **Main Landing Page** | `http://localhost/queuepilot/` |
| **Features / Pricing / Register** | `/features`, `/pricing`, `/register` |
| **Platform Owner Login** | `http://localhost/queuepilot/platform-admin/login` |
| **Platform Owner Console** | `http://localhost/queuepilot/admin` |
| **Approve / Manage Clinics** | `http://localhost/queuepilot/admin/clinics` |
| **Other Platform Admin Pages** | `/admin/billing`, `/admin/plans`, `/admin/support`, `/admin/monitor`, `/admin/features`, `/admin/organisations` |

> **Note:** `SECURITY_REQUIRE_2FA_SUPER=false` is currently set in [.env](file:///c:/xampp/htdocs/queuepilot/.env). If set to `true`, the platform owner is redirected to `/settings/security?2fa=required` until 2FA is enrolled.

---

### 4. When Someone Registers a Clinic: Flow & Links Received

*(Defined in [routes/web.php](file:///c:/xampp/htdocs/queuepilot/routes/web.php), [PublicController.php](file:///c:/xampp/htdocs/queuepilot/app/Http/Controllers/PublicController.php), and [WelcomeService.php](file:///c:/xampp/htdocs/queuepilot/app/Services/WelcomeService.php).)*

#### Step A: Immediately upon registering (`/register`)
1. The clinic is created with `billing_status = 'pending'`, and the owner is signed in and redirected to **`/getting-started`** (the setup checklist).
2. They are sent an **email verification link** (check [storage/logs/mail.log](file:///c:/xampp/htdocs/queuepilot/storage/logs/mail.log)):
   - `http://localhost/queuepilot/verify-email/{token}`

#### Step B: After the Platform Owner approves (or grants a 14-day trial) at `/admin/clinics`
`WelcomeService` sends the **"Your clinic is ready"** email (again logged to [storage/logs/mail.log](file:///c:/xampp/htdocs/queuepilot/storage/logs/mail.log)), which contains:

1. **One-time Welcome / Set-Password Link** (expires in 14 days):
   - `<opsUrl>/welcome/{token}`
2. **Clinic Admin / Staff Links**:
   - **Staff Sign-In**: `<opsUrl>/login`
   - **Clinic Admin / Reception Dashboard**: `<opsUrl>/app`
   - **Clinic Settings & Display Keys**: `<opsUrl>/settings` and `<opsUrl>/settings/displays`
   - **Doctor Workspace**: `<opsUrl>/doctor`
3. **Patient Screen & Patient-Facing URLs**:
   - **Waiting-Room TV / Patient Queue Board**: `<siteUrl>/board/{key}` *(this is the main patient screen URL included in the welcome email)*
   - **Live Screen / Patient Position Check**: `<siteUrl>/live/{key}` and `<siteUrl>/board/{key}/position`
   - **Patient Token Tracking Link** *(printed on each issued token receipt/QR)*: `<siteUrl>/t/{token}`
   - **Waiting-Room Kiosk** *(if enabled)*: `<siteUrl>/kiosk/{key}`
   - **Online Booking** *(if the clinic opts in)*: `<siteUrl>/book/{slug}`

> **Local vs. Subdomain Hosting (`<siteUrl>` & `<opsUrl>`):**
> - On a single-host XAMPP setup (without `APP_DOMAIN` configured), both `<siteUrl>` and `<opsUrl>` are your `APP_URL` (e.g., `http://localhost/queuepilot`).
> - In production with `APP_DOMAIN` set (e.g., `queue.lk`), `<siteUrl>` is the public subdomain (`https://<slug>.queue.lk`) and `<opsUrl>` is a separate, unguessable staff/admin subdomain (`https://<ops_slug>.queue.lk`).