-- Fix business_type constraint to allow any string value
-- This script removes the restrictive CHECK constraint that only allows 'individual' or 'company'

-- Step 1: Remove the existing CHECK constraint for business_type
ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_type_values;

-- Step 2: Remove the business fields constraint that enforces business_type for merchants
ALTER TABLE users DROP CONSTRAINT IF EXISTS check_business_fields_for_merchants;

-- Step 3: Add a more flexible constraint that only ensures business_type is a string
-- (This is optional - we can leave it without any constraint for maximum flexibility)
-- ALTER TABLE users ADD CONSTRAINT check_business_type_string 
-- CHECK (business_type IS NULL OR business_type::text IS NOT NULL);

-- Step 4: Update the column comment to reflect the new flexibility
COMMENT ON COLUMN users.business_type IS 'Business type: any string value (merchants only)';

-- Step 5: Verify the constraint has been removed
-- You can run this query to check:
-- SELECT conname, consrc FROM pg_constraint WHERE conrelid = 'users'::regclass AND conname LIKE '%business_type%';

-- Step 6: Test that any business type can now be inserted
-- Example test queries:
-- UPDATE users SET business_type = 'LLC' WHERE user_type = 'merchant' AND id = 'your-user-id';
-- UPDATE users SET business_type = 'Corporation' WHERE user_type = 'merchant' AND id = 'your-user-id';
-- UPDATE users SET business_type = 'Partnership' WHERE user_type = 'merchant' AND id = 'your-user-id';
