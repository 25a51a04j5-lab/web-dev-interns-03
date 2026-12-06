
-- Week 3 workflow schema updates

-- Interview assignment and cancellation
ALTER TABLE interviews
  ADD COLUMN interviewer_id BIGINT UNSIGNED NULL AFTER scheduled_by,
  ADD COLUMN cancellation_reason TEXT NULL AFTER notes,
  ADD CONSTRAINT interviews_interviewer_fk
    FOREIGN KEY (interviewer_id) REFERENCES users(id) ON DELETE RESTRICT;

-- Interview reschedule audit history
CREATE TABLE interview_reschedule_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  interview_id BIGINT UNSIGNED NOT NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  previous_scheduled_at TIMESTAMP NOT NULL,
  new_scheduled_at TIMESTAMP NOT NULL,
  previous_meeting_url TEXT,
  new_meeting_url TEXT,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT interview_history_fk
    FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE,
  CONSTRAINT interview_history_actor_fk
    FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT
);

-- Offer template fields and KPI timestamps
ALTER TABLE offers
  ADD COLUMN salary DECIMAL(12,2) NULL,
  ADD COLUMN salary_currency CHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN start_date DATE NULL,
  ADD COLUMN expiry_date DATE NULL,
  ADD COLUMN template_snapshot JSON NULL,
  ADD COLUMN accepted_at TIMESTAMP NULL,
  ADD COLUMN declined_at TIMESTAMP NULL;

-- Notification retry tracking
ALTER TABLE notification_events
  MODIFY COLUMN delivery_status VARCHAR(40) NOT NULL DEFAULT 'pending',
  ADD COLUMN attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN last_error TEXT NULL;

-- Interview lookup and double-booking checks
CREATE INDEX interviews_interviewer_schedule_idx
  ON interviews (interviewer_id, scheduled_at, status);

CREATE INDEX offers_status_issued_idx
  ON offers (status, issued_at);

CREATE INDEX notifications_status_attempted_idx
  ON notification_events (delivery_status, attempted_at);
