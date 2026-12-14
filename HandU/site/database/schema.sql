-- Nur Al-Haram — schema
-- Target: MySQL 5.7+ / 8.x (phpMyAdmin can import this file directly).
-- Written to the strict subset that both MySQL and SQLite accept, so the same
-- file can seed the browser demo (see PLAN-BUILD.md §1).
--
-- 5.7 has no JSON functions, no CHECK constraints and no utf8mb4_0900 collations.
-- Nothing below relies on any of them.

SET NAMES utf8mb4;

-- ------------------------------------------------------------ journey types
-- What kind of trip this agency sells.
--
-- It shipped with Hajj and Umrah written into the code — a dropdown with two
-- options, and a filter that only knew those two words. An agency that adds
-- Ziyarah tours or a Ramadan programme in Jerusalem should be able to type the
-- name and have it appear in the form, the filter and the website, without a
-- developer. The two it ships with are rows here, not constants.
CREATE TABLE journey_types (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(40)  NOT NULL,             -- 'Umrah', 'Hajj', 'Ziyarah'
  blurb       VARCHAR(160) NOT NULL DEFAULT '',  -- one line under the heading
  is_published TINYINT NOT NULL DEFAULT 1,       -- shown as a filter on the site
  sort_order  INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_journey_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------- packages

CREATE TABLE packages (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(80)  NOT NULL,
  trip_type     VARCHAR(40)  NOT NULL,           -- matches journey_types.name
  name          VARCHAR(120) NOT NULL,
  cover_image   VARCHAR(80)  NOT NULL,           -- media slug, resolved by inc/media
  price_sar     INT UNSIGNED NOT NULL,           -- the supplier price, in riyals
  days          SMALLINT UNSIGNED NOT NULL,
  stars         TINYINT UNSIGNED NOT NULL,
  description   TEXT         NOT NULL,
  route         VARCHAR(120) NOT NULL,           -- 'Jeddah · Makkah · Madinah'
  group_size    SMALLINT UNSIGNED NOT NULL DEFAULT 40,
  is_published  TINYINT NOT NULL DEFAULT 1,
  is_featured   TINYINT NOT NULL DEFAULT 0,      -- shows on the home screen
  featured_label VARCHAR(40) NOT NULL DEFAULT '',-- 'Most Popular', 'Family Friendly'
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL,
  updated_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_packages_slug (slug),
  KEY idx_packages_live (is_published, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per departure. seats_left is what the site sells; seats_held is what
-- submitted-but-unconfirmed requests are holding. The atomic claim in
-- app/data/packages.php works on this table alone.
CREATE TABLE package_dates (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id    INT UNSIGNED NOT NULL,
  depart_date   DATE         NOT NULL,
  seats_total   SMALLINT UNSIGNED NOT NULL,
  seats_left    SMALLINT UNSIGNED NOT NULL,
  seats_held    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  group_size    SMALLINT UNSIGNED NOT NULL,
  price_override_sar INT UNSIGNED DEFAULT NULL,
  is_open       TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_date (package_id, depart_date),
  KEY idx_dates_open (package_id, is_open, depart_date),
  CONSTRAINT fk_dates_package FOREIGN KEY (package_id) REFERENCES packages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE package_includes (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id    INT UNSIGNED NOT NULL,
  icon          VARCHAR(40)  NOT NULL,
  label         VARCHAR(80)  NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_includes (package_id, sort_order),
  CONSTRAINT fk_includes_package FOREIGN KEY (package_id) REFERENCES packages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE package_hotels (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_id    INT UNSIGNED NOT NULL,
  city          VARCHAR(40)  NOT NULL,           -- 'Makkah' | 'Madinah'
  name          VARCHAR(120) NOT NULL,
  stars         TINYINT UNSIGNED NOT NULL,
  distance_note VARCHAR(120) NOT NULL DEFAULT '',
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_hotels (package_id, sort_order),
  CONSTRAINT fk_hotels_package FOREIGN KEY (package_id) REFERENCES packages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------- booking options

-- Service tiers, room types, payment choices, traveller bands and the extra
-- seats sold by phone. All editable in the admin, none of it in code.
CREATE TABLE tiers (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(40)  NOT NULL,
  extra_sar     INT UNSIGNED NOT NULL DEFAULT 0,
  description   VARCHAR(120) NOT NULL DEFAULT '',
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tier_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE room_types (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  label         VARCHAR(60) NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payment_options (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  label         VARCHAR(60) NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- price_factor is applied to the tier price: children pay 75%, infants 10%.
CREATE TABLE age_groups (
  id            VARCHAR(20) NOT NULL,
  label         VARCHAR(40) NOT NULL,
  ages          VARCHAR(40) NOT NULL,
  price_factor  DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------- content

CREATE TABLE media (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(80)  NOT NULL,           -- 'makkah-hero' — what templates use
  file_path     VARCHAR(200) NOT NULL,           -- 'images/makkah-hero.webp' or 'uploads/..'
  thumb_path    VARCHAR(200) NOT NULL DEFAULT '',
  alt           VARCHAR(200) NOT NULL DEFAULT '',
  category      VARCHAR(40)  NOT NULL DEFAULT '',-- 'Makkah' | 'Madinah' | 'Our Groups'
  caption       VARCHAR(160) NOT NULL DEFAULT '',
  width         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  height        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  bytes         INT UNSIGNED NOT NULL DEFAULT 0,
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_slug (slug),
  KEY idx_media_cat (category, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE pages (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(60)  NOT NULL,           -- 'home', 'about', 'why-us', 'customize'
  title         VARCHAR(160) NOT NULL,
  intro         TEXT         NOT NULL,           -- the line under the heading
  meta_title    VARCHAR(160) NOT NULL DEFAULT '',
  meta_description VARCHAR(300) NOT NULL DEFAULT '',
  is_published  TINYINT NOT NULL DEFAULT 1,
  updated_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pages_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Every editable string on the site that is not a package, page or FAQ:
-- headings, hero copy, button labels, section titles. Key/value so the admin
-- can list and edit them generically without a new screen per string.
CREATE TABLE settings (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `group`       VARCHAR(40)  NOT NULL DEFAULT 'general',
  `key`         VARCHAR(80)  NOT NULL,
  value         TEXT         NOT NULL,
  label         VARCHAR(120) NOT NULL DEFAULT '',
  input_type    VARCHAR(20)  NOT NULL DEFAULT 'text',  -- text|textarea|number|tel|email|url
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_settings_key (`key`),
  KEY idx_settings_group (`group`, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE faqs (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question      VARCHAR(300) NOT NULL,
  answer        TEXT         NOT NULL,
  show_on_home  TINYINT NOT NULL DEFAULT 0,
  is_published  TINYINT NOT NULL DEFAULT 1,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE benefits (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  icon          VARCHAR(40)  NOT NULL,
  title         VARCHAR(80)  NOT NULL,
  body          VARCHAR(300) NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE credentials (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  icon          VARCHAR(40)  NOT NULL,
  title         VARCHAR(80)  NOT NULL,
  detail        VARCHAR(120) NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE reasons (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  icon          VARCHAR(40)  NOT NULL,
  label         VARCHAR(80)  NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE how_steps (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  icon          VARCHAR(40)  NOT NULL,
  title         VARCHAR(60)  NOT NULL,
  body          VARCHAR(160) NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE reviews (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  author        VARCHAR(60)  NOT NULL,
  location      VARCHAR(60)  NOT NULL,
  quote         TEXT         NOT NULL,
  stars         TINYINT UNSIGNED NOT NULL DEFAULT 5,
  is_published  TINYINT NOT NULL DEFAULT 1,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Policies are long-form documents; each section is a row so the admin can
-- edit a paragraph rather than pasting HTML.
CREATE TABLE policy_sections (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  policy        VARCHAR(20)  NOT NULL,           -- 'terms' | 'privacy'
  title         VARCHAR(120) NOT NULL,
  body          TEXT         NOT NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_policy (policy, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------- enquiries

-- Every submitted request: booking, contact, custom. The site's whole
-- commercial purpose, in one table.
CREATE TABLE enquiries (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference     VARCHAR(20)  NOT NULL,           -- 'NAH-XXXXXXXX'
  kind          VARCHAR(20)  NOT NULL,           -- booking|contact|custom
  status        VARCHAR(20)  NOT NULL DEFAULT 'new', -- new|contacted|booked|lost
  name          VARCHAR(80)  NOT NULL,
  phone         VARCHAR(30)  NOT NULL,
  email         VARCHAR(100) NOT NULL DEFAULT '',
  notes         TEXT         NOT NULL DEFAULT '',
  package_id    INT UNSIGNED DEFAULT NULL,
  package_date_id INT UNSIGNED DEFAULT NULL,
  depart_date   DATE         DEFAULT NULL,
  party_json    VARCHAR(200) NOT NULL DEFAULT '',-- {"adults":2,...}
  tier          VARCHAR(40)  NOT NULL DEFAULT '',
  room          VARCHAR(60)  NOT NULL DEFAULT '',
  payment       VARCHAR(60)  NOT NULL DEFAULT '',
  total_sar     INT UNSIGNED DEFAULT NULL,
  total_lkr     INT UNSIGNED DEFAULT NULL,
  rate_used     DECIMAL(10,2) DEFAULT NULL,      -- the rate shown at the time
  extras_json   VARCHAR(500) NOT NULL DEFAULT '',-- custom-trip answers
  admin_notes   TEXT         NOT NULL DEFAULT '',
  -- 'website' | 'office' | 'confirmed': who created it decides whether the
  -- hold-expiry job may take its seats back. An office booking never expires.
  source        VARCHAR(16)  NOT NULL DEFAULT 'website',
  idempotency_key VARCHAR(64) NOT NULL DEFAULT '',
  -- A booking the customer submitted belongs to them: these mark it locked so
  -- the office cannot quietly rewrite what somebody asked for. Unlocking
  -- requires a reason, and both reasons are kept.
  locked_at       DATETIME DEFAULT NULL,
  locked_by       INT UNSIGNED DEFAULT NULL,
  lock_reason     VARCHAR(200) NOT NULL DEFAULT '',
  unlocked_reason VARCHAR(200) NOT NULL DEFAULT '',
  unlocked_at     DATETIME DEFAULT NULL,
  unlocked_by     INT UNSIGNED DEFAULT NULL,
  created_at    DATETIME NOT NULL,
  handled_at    DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_enquiry_ref (reference),
  KEY idx_enquiry_status (status, created_at),
  KEY idx_enquiry_kind (kind, created_at),
  KEY idx_enquiry_idem (idempotency_key),
  CONSTRAINT fk_enquiry_package FOREIGN KEY (package_id) REFERENCES packages (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------- admin

CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email         VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,           -- password_hash(), bcrypt or argon2
  name          VARCHAR(80)  NOT NULL DEFAULT '',
  role          VARCHAR(20)  NOT NULL DEFAULT 'admin', -- admin|editor
  is_active     TINYINT NOT NULL DEFAULT 1,
  last_login_at DATETIME DEFAULT NULL,
  created_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sessions (
  id            VARCHAR(64) NOT NULL,            -- random 32 bytes, hex
  user_id       INT UNSIGNED NOT NULL,
  ip            VARCHAR(45) NOT NULL DEFAULT '',
  user_agent    VARCHAR(200) NOT NULL DEFAULT '',
  created_at    DATETIME NOT NULL,
  expires_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Money and availability changes need an audit trail; a disputed seat has to
-- have an answer. Cheap to write, and the admin shows it.
-- Every alert the site owes somebody, one row per channel.
--
-- A booking is written to the bookings table first and to this queue second, in
-- the same request. The queue is what actually goes out — to the office phone by
-- SMS, to the office WhatsApp group, by email — and each row records whether it
-- went, so a dead gateway never loses the booking itself and the office can see
-- on the dashboard that an alert did not leave.
CREATE TABLE alerts (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  enquiry_id    INT UNSIGNED DEFAULT NULL,
  channel       VARCHAR(20)  NOT NULL,           -- 'sms' | 'whatsapp' | 'email' | 'push'
  target        VARCHAR(120) NOT NULL DEFAULT '', -- the number the alert goes to
  body          VARCHAR(1000) NOT NULL DEFAULT '',
  status        VARCHAR(12)  NOT NULL DEFAULT 'queued', -- 'queued' | 'sent' | 'failed' | 'skipped'
  attempts      INT UNSIGNED NOT NULL DEFAULT 0,
  error         VARCHAR(300) NOT NULL DEFAULT '',
  created_at    DATETIME NOT NULL,
  sent_at       DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_alert_status (status, created_at),
  KEY idx_alert_enquiry (enquiry_id),
  CONSTRAINT fk_alert_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE audit_log (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED DEFAULT NULL,
  action        VARCHAR(40)  NOT NULL,           -- 'package.update', 'enquiry.status'
  entity        VARCHAR(40)  NOT NULL,
  entity_id     INT UNSIGNED DEFAULT NULL,
  detail        VARCHAR(500) NOT NULL DEFAULT '',
  created_at    DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_audit_time (created_at),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Simple server-side rate limiting without Redis: one row per window.
CREATE TABLE rate_limits (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bucket        VARCHAR(80) NOT NULL,            -- 'login:1.2.3.4'
  hits          INT UNSIGNED NOT NULL DEFAULT 0,
  window_start  DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bucket (bucket),
  KEY idx_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Schema version, so /health can report whether the database needs updating.
CREATE TABLE schema_meta (
  `key`         VARCHAR(40) NOT NULL,
  value         VARCHAR(200) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------- payments
-- Money received against a booking.
--
-- Deliberately a ledger, not a boolean: "paid" is not true or false in this
-- business, it is a deposit now and the balance before the flight. Each row is
-- one receipt, so the total received is the sum of the rows and a mistake is
-- corrected by adding a note rather than overwriting history.
CREATE TABLE payments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  enquiry_id    INT UNSIGNED NOT NULL,
  amount_lkr    INT UNSIGNED NOT NULL,
  method        VARCHAR(30)  NOT NULL DEFAULT 'cash',   -- cash|bank|card|other
  reference     VARCHAR(60)  NOT NULL DEFAULT '',       -- receipt no or slip
  note          VARCHAR(200) NOT NULL DEFAULT '',
  received_on   DATE         NOT NULL,
  recorded_by   INT UNSIGNED DEFAULT NULL,
  created_at    DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_payment_enquiry (enquiry_id, received_on),
  CONSTRAINT fk_payment_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO schema_meta (`key`, value) VALUES ('version', '1');
INSERT INTO schema_meta (`key`, value) VALUES ('installed_at', '');
-- Filled in by the installer if the sample data fails to load, so the state is
-- visible in phpMyAdmin rather than only in a log nobody reads.
INSERT INTO schema_meta (`key`, value) VALUES ('seed_error', '');
