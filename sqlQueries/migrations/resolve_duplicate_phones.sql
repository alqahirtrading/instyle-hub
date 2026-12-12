-- Cleanup script: Resolve duplicate phone numbers
-- WARNING: Review the results from find_duplicate_phones.sql before running this
-- 
-- This script will:
-- 1. Keep the oldest account (by created_at) for each phone number
-- 2. Set phone to NULL for duplicate accounts
--
-- IMPORTANT: Review the changes in a transaction first, then commit if correct

BEGIN;

-- First, let's see what will be changed (run this to preview)
-- Uncomment the SELECT below and comment the UPDATE to preview changes
/*
SELECT 
    id,
    phone,
    email,
    name,
    created_at,
    user_type,
    'Will be set to NULL' as new_phone_value
FROM users u1
WHERE u1.phone IS NOT NULL
AND u1.id NOT IN (
    -- Keep the oldest account for each phone
    SELECT DISTINCT ON (phone) id
    FROM users
    WHERE phone IS NOT NULL
    ORDER BY phone, created_at
)
ORDER BY phone, created_at;
*/

-- Update: Set phone to NULL for duplicate accounts (keeping the oldest)
UPDATE users
SET phone = NULL,
    updated_at = NOW()
WHERE phone IS NOT NULL
AND id NOT IN (
    -- Keep the oldest account for each phone number
    SELECT DISTINCT ON (phone) id
    FROM users
    WHERE phone IS NOT NULL
    ORDER BY phone, created_at
);

-- Verify no duplicates remain
DO $$
DECLARE
    remaining_duplicates INTEGER;
BEGIN
    SELECT COUNT(*) INTO remaining_duplicates
    FROM (
        SELECT phone, COUNT(*) as cnt
        FROM users
        WHERE phone IS NOT NULL
        GROUP BY phone
        HAVING COUNT(*) > 1
    ) duplicates;
    
    IF remaining_duplicates > 0 THEN
        RAISE EXCEPTION 'Still found % duplicate phone numbers after cleanup. Please review manually.', remaining_duplicates;
    ELSE
        RAISE NOTICE 'Successfully resolved all duplicate phone numbers.';
    END IF;
END $$;

-- Uncomment COMMIT; when you're satisfied with the changes
-- COMMIT;

-- To rollback if needed, run: ROLLBACK;
