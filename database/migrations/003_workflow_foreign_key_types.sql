-- Align workflow actor columns with the unsigned BIGINT users primary key.
-- Safe to apply after 002 on both fresh and previously migrated databases.

ALTER TABLE interviews
  DROP FOREIGN KEY interviews_interviewer_fk,
  MODIFY COLUMN interviewer_id BIGINT UNSIGNED NULL,
  ADD CONSTRAINT interviews_interviewer_fk
    FOREIGN KEY (interviewer_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE interview_reschedule_history
  DROP FOREIGN KEY interview_history_actor_fk,
  MODIFY COLUMN changed_by BIGINT UNSIGNED NOT NULL,
  ADD CONSTRAINT interview_history_actor_fk
    FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT;
