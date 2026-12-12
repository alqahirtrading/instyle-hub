-- Adds OneSignal player ID columns to users table if they do not exist
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS onesignal_player_id TEXT,
  ADD COLUMN IF NOT EXISTS onesignal_player_id_updated_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_users_onesignal_player_id
  ON users(onesignal_player_id)
  WHERE onesignal_player_id IS NOT NULL;

COMMENT ON COLUMN users.onesignal_player_id IS 'OneSignal player (subscription) ID for this user';
COMMENT ON COLUMN users.onesignal_player_id_updated_at IS 'Timestamp when OneSignal player ID was last updated';

