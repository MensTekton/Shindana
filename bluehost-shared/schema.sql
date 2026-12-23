CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer','producer','manager','admin') NOT NULL DEFAULT 'customer',
  active TINYINT(1) NOT NULL DEFAULT 1,
  permissions_json JSON NOT NULL,
  mfa_secret VARBINARY(256) NULL,
  mfa_enabled TINYINT(1) NOT NULL DEFAULT 0,
  mfa_last_counter BIGINT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  expires_at DATETIME(6) NOT NULL,
  used_at DATETIME(6) NULL,
  INDEX reset_user_active (user_id, used_at, expires_at),
  CONSTRAINT password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS onboarding (
  user_id CHAR(36) PRIMARY KEY,
  answers_json JSON NOT NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT onboarding_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assets (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  details_json JSON NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX assets_owner_created (owner_id, created_at),
  CONSTRAINT assets_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_requests (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  assigned_to CHAR(36) NULL,
  line VARCHAR(80) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'submitted',
  details_json JSON NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX quotes_customer_created (customer_id, created_at),
  INDEX quotes_queue (status, assigned_to, created_at),
  CONSTRAINT quote_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT quote_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_options (
  id CHAR(36) PRIMARY KEY,
  quote_id CHAR(36) NOT NULL,
  carrier VARCHAR(120) NOT NULL,
  premium_cents INT UNSIGNED NOT NULL,
  premium_period VARCHAR(20) NOT NULL DEFAULT 'annual',
  coverage_json JSON NOT NULL,
  valid_through DATE NULL,
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX options_quote_created (quote_id, created_at),
  CONSTRAINT option_quote FOREIGN KEY (quote_id) REFERENCES quote_requests(id) ON DELETE CASCADE,
  CONSTRAINT option_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS claims (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  assigned_to CHAR(36) NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'reported',
  escalated TINYINT(1) NOT NULL DEFAULT 0,
  details_json JSON NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX claims_customer_created (customer_id, created_at),
  CONSTRAINT claim_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT claim_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customer_notes (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  author_id CHAR(36) NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX notes_customer_created (customer_id, created_at),
  CONSTRAINT note_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT note_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_requests (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  subject VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  staff_reply TEXT NULL,
  replied_at DATETIME(6) NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX support_customer_created (customer_id, created_at),
  CONSTRAINT support_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_payment_requests (
  id CHAR(36) PRIMARY KEY,
  quote_id CHAR(36) NOT NULL,
  option_id CHAR(36) NOT NULL,
  customer_id CHAR(36) NOT NULL,
  preference VARCHAR(24) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'requested',
  payment_method VARCHAR(32) NULL,
  receipt_number VARCHAR(80) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX quote_payment_status (status, created_at),
  CONSTRAINT quote_payment_quote FOREIGN KEY (quote_id) REFERENCES quote_requests(id) ON DELETE CASCADE,
  CONSTRAINT quote_payment_option FOREIGN KEY (option_id) REFERENCES quote_options(id) ON DELETE CASCADE,
  CONSTRAINT quote_payment_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS broadcasts (
  id CHAR(36) PRIMARY KEY,
  author_id CHAR(36) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT broadcast_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS broadcast_recipients (
  broadcast_id CHAR(36) NOT NULL,
  recipient_id CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (broadcast_id, recipient_id),
  INDEX broadcast_recipient_user (recipient_id, broadcast_id),
  CONSTRAINT broadcast_recipient_message FOREIGN KEY (broadcast_id) REFERENCES broadcasts(id) ON DELETE CASCADE,
  CONSTRAINT broadcast_recipient_user FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS staff_messages (
  id CHAR(36) PRIMARY KEY,
  sender_id CHAR(36) NOT NULL,
  subject VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX staff_messages_created (created_at),
  CONSTRAINT staff_message_sender FOREIGN KEY (sender_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id CHAR(36) NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_email VARCHAR(254) NOT NULL,
  action VARCHAR(100) NOT NULL,
  object_type VARCHAR(60) NOT NULL,
  object_id VARCHAR(64) NULL,
  remote_ip VARBINARY(16) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX audit_created (created_at),
  CONSTRAINT audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_limits (
  bucket_hash CHAR(64) PRIMARY KEY,
  attempts INT UNSIGNED NOT NULL,
  window_started DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(80) NOT NULL,
  delivery_status VARCHAR(24) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  delivered_at DATETIME(6) NULL,
  INDEX notification_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Support chat and customer-approved voice/video sessions. These are additive
-- tables so an in-place import preserves all existing Shindana records.
CREATE TABLE IF NOT EXISTS support_messages (
  id CHAR(36) PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  sender_id CHAR(36) NOT NULL,
  body_encrypted MEDIUMTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX support_messages_request (request_id, created_at),
  CONSTRAINT support_message_request FOREIGN KEY (request_id) REFERENCES support_requests(id) ON DELETE CASCADE,
  CONSTRAINT support_message_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_assignments (
  request_id CHAR(36) PRIMARY KEY,
  staff_id CHAR(36) NOT NULL,
  assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT support_assignment_request FOREIGN KEY (request_id) REFERENCES support_requests(id) ON DELETE CASCADE,
  CONSTRAINT support_assignment_staff FOREIGN KEY (staff_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_calls (
  id CHAR(36) PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  customer_id CHAR(36) NOT NULL,
  staff_id CHAR(36) NULL,
  mode ENUM('audio','video') NOT NULL,
  status ENUM('waiting','active','ended') NOT NULL DEFAULT 'waiting',
  offer_encrypted MEDIUMTEXT NOT NULL,
  answer_encrypted MEDIUMTEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  expires_at DATETIME(6) NOT NULL,
  INDEX support_calls_request (request_id, status, created_at),
  INDEX support_calls_expiry (status, expires_at),
  CONSTRAINT support_call_request FOREIGN KEY (request_id) REFERENCES support_requests(id) ON DELETE CASCADE,
  CONSTRAINT support_call_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT support_call_staff FOREIGN KEY (staff_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Additive office payment record and receipt register. This records payments
-- entered by staff; it does not process card or bank payments.
CREATE TABLE IF NOT EXISTS agency_payment_records (
  id CHAR(36) PRIMARY KEY,
  confirmation_number VARCHAR(40) NULL UNIQUE,
  transaction_type ENUM('customer_payment','provider_remittance') NOT NULL,
  customer_id CHAR(36) NULL,
  customer_name_snapshot VARCHAR(120) NOT NULL,
  customer_email_snapshot VARCHAR(254) NOT NULL,
  service_description VARCHAR(180) NOT NULL,
  amount_cents INT UNSIGNED NOT NULL,
  fee_cents INT UNSIGNED NOT NULL DEFAULT 0,
  total_cents INT UNSIGNED NOT NULL,
  payment_status ENUM('paid','unpaid') NOT NULL DEFAULT 'unpaid',
  payment_method ENUM('cash','check','external_card','external_ach','financing','other') NOT NULL DEFAULT 'other',
  payee_type ENUM('broker','insurance_company','finance_company','other') NOT NULL DEFAULT 'broker',
  payee_name VARCHAR(180) NOT NULL DEFAULT 'Shindana',
  external_reference VARCHAR(120) NULL,
  related_record_id CHAR(36) NULL,
  note VARCHAR(1000) NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  paid_at DATETIME(6) NULL,
  INDEX payment_records_customer (customer_id, created_at),
  INDEX payment_records_status (payment_status, created_at),
  CONSTRAINT payment_record_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT payment_record_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT payment_record_related FOREIGN KEY (related_record_id) REFERENCES agency_payment_records(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A shared registry prevents internal confirmations and provider references
-- from being reused across different payment record types.
CREATE TABLE IF NOT EXISTS payment_reference_registry (
  reference_number VARCHAR(120) PRIMARY KEY,
  reference_type VARCHAR(40) NOT NULL,
  record_type VARCHAR(40) NOT NULL,
  record_id CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX payment_reference_record (record_type, record_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Repair any historical duplicate quote receipt values before registering
-- them. The replacement is deterministic per payment row and is unique.
UPDATE quote_payment_requests AS q
JOIN (
  SELECT duplicate_rows.receipt_number, duplicate_rows.keep_id
  FROM (
    SELECT receipt_number, MIN(id) AS keep_id
    FROM quote_payment_requests
    WHERE receipt_number IS NOT NULL AND receipt_number<>''
    GROUP BY receipt_number
    HAVING COUNT(*) > 1
  ) AS duplicate_rows
) AS duplicates ON duplicates.receipt_number=q.receipt_number
SET q.receipt_number=CONCAT('SHI-LEGACY-',REPLACE(q.id,'-',''))
WHERE q.id<>duplicates.keep_id;

INSERT IGNORE INTO payment_reference_registry(reference_number,reference_type,record_type,record_id)
SELECT receipt_number,'legacy_quote_receipt','quote_payment_request',id
FROM quote_payment_requests WHERE receipt_number IS NOT NULL AND receipt_number<>'';
