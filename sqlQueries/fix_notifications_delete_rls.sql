-- Fix Notifications Delete RLS Policy
-- This script adds a DELETE policy to allow users to delete their own notifications

-- Step 1: Drop existing delete policy if it exists (to avoid conflicts)
DROP POLICY IF EXISTS "notifications_delete_by_recipient" ON public.notifications;

-- Step 2: Create DELETE policy for recipients
-- Users can delete notifications that were sent to them
CREATE POLICY "notifications_delete_by_recipient"
ON public.notifications
FOR DELETE
USING (sent_to = auth.uid());

-- Step 3: (Optional) Allow senders to also delete notifications they sent
-- Uncomment the following if you want senders to be able to delete their sent notifications
-- DROP POLICY IF EXISTS "notifications_delete_by_sender" ON public.notifications;
-- CREATE POLICY "notifications_delete_by_sender"
-- ON public.notifications
-- FOR DELETE
-- USING (sent_by = auth.uid());

-- Step 4: Verify the policy was created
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
WHERE tablename = 'notifications' AND cmd = 'DELETE'
ORDER BY policyname;

-- Step 5: Show all notification policies for reference
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'notifications'
ORDER BY cmd, policyname;
