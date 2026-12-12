-- Add FCM token field to users table
ALTER TABLE users 
ADD COLUMN fcm_token TEXT,
ADD COLUMN fcm_token_updated_at TIMESTAMP WITH TIME ZONE;

-- Create index on fcm_token for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_fcm_token ON users(fcm_token) WHERE fcm_token IS NOT NULL;

-- Add comment to document the field
COMMENT ON COLUMN users.fcm_token IS 'Firebase Cloud Messaging token for push notifications';
COMMENT ON COLUMN users.fcm_token_updated_at IS 'Timestamp when FCM token was last updated';
