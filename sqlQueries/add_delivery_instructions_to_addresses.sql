-- Add delivery_instructions column to user_addresses table
-- This allows users to provide optional delivery instructions when adding an address

ALTER TABLE user_addresses
ADD COLUMN IF NOT EXISTS delivery_instructions TEXT;

-- Add comment for documentation
COMMENT ON COLUMN user_addresses.delivery_instructions IS 'Optional delivery instructions provided by the user (e.g., "Leave at front door", "Ring doorbell", "Call before delivery")';
