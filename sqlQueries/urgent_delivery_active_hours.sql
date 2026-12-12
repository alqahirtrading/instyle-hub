-- Daily hours for urgent delivery, stored as a clock time in India (Asia/Kolkata).
-- Null means the plan is not limited by time of day.
-- Run this in the Supabase SQL editor before saving plans with the new fields.

ALTER TABLE urgent_delivery
  ADD COLUMN IF NOT EXISTS active_start_time TIME,
  ADD COLUMN IF NOT EXISTS active_end_time TIME;

COMMENT ON COLUMN urgent_delivery.active_start_time IS
  'Daily start clock in India time (Asia/Kolkata). Null means all day.';
COMMENT ON COLUMN urgent_delivery.active_end_time IS
  'Daily end clock in India time (Asia/Kolkata), inclusive. Null means all day.';
