-- Add recipient targeting for staff announcements. Existing broadcasts have
-- no rows in this table and remain visible to all staff.
CREATE TABLE IF NOT EXISTS broadcast_recipients (
  broadcast_id CHAR(36) NOT NULL,
  recipient_id CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (broadcast_id, recipient_id),
  INDEX broadcast_recipient_user (recipient_id, broadcast_id),
  CONSTRAINT broadcast_recipient_message FOREIGN KEY (broadcast_id) REFERENCES broadcasts(id) ON DELETE CASCADE,
  CONSTRAINT broadcast_recipient_user FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
