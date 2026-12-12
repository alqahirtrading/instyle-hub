-- Check existing objects script
-- Run this to see what already exists in your database

-- Check if user_addresses table exists
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = 'user_addresses' 
            AND table_schema = 'public'
        ) THEN 'user_addresses table EXISTS'
        ELSE 'user_addresses table DOES NOT EXIST'
    END as table_status;

-- Check existing policies on user_addresses
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'user_addresses'
ORDER BY policyname;

-- Check existing indexes on user_addresses
SELECT 
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename = 'user_addresses'
ORDER BY indexname;

-- Check existing triggers on user_addresses
SELECT 
    trigger_name,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE event_object_table = 'user_addresses'
ORDER BY trigger_name;

-- Check if RLS is enabled on user_addresses
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables 
WHERE tablename = 'user_addresses';

-- Check existing functions
SELECT 
    proname,
    prosrc
FROM pg_proc 
WHERE proname IN ('update_updated_at_column', 'ensure_single_default_address')
ORDER BY proname;
