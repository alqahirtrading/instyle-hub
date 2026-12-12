-- Diagnostic script: Find duplicate phone numbers
-- Run this to see which phone numbers are duplicated

SELECT 
    phone,
    COUNT(*) as duplicate_count,
    array_agg(id ORDER BY created_at) as user_ids,
    array_agg(email ORDER BY created_at) as emails,
    array_agg(name ORDER BY created_at) as names,
    array_agg(created_at ORDER BY created_at) as created_dates,
    array_agg(user_type ORDER BY created_at) as user_types
FROM users
WHERE phone IS NOT NULL
GROUP BY phone
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, phone;

-- Detailed view of duplicate accounts
SELECT 
    u1.id,
    u1.phone,
    u1.email,
    u1.name,
    u1.user_type,
    u1.created_at,
    u1.updated_at,
    CASE 
        WHEN u1.id = (SELECT id FROM users WHERE phone = u1.phone ORDER BY created_at LIMIT 1) 
        THEN 'KEEP (oldest)'
        ELSE 'RESOLVE (duplicate)'
    END as action
FROM users u1
WHERE u1.phone IN (
    SELECT phone 
    FROM users 
    WHERE phone IS NOT NULL 
    GROUP BY phone 
    HAVING COUNT(*) > 1
)
ORDER BY u1.phone, u1.created_at;
