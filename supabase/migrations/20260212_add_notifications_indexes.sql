-- Improve notification query performance for realtime and API reads.
CREATE INDEX IF NOT EXISTS idx_notifications_sent_to
ON public.notifications(sent_to);

-- Partial index for unread filters and bulk mark-as-read updates.
CREATE INDEX IF NOT EXISTS idx_notifications_sent_to_read_unread
ON public.notifications(sent_to, read)
WHERE read = false;

-- Supports ordering by newest notifications first.
CREATE INDEX IF NOT EXISTS idx_notifications_created_at_desc
ON public.notifications(created_at DESC);
