-- Update storage bucket to accept video files
-- This script should be run in the Supabase dashboard under Storage > Settings

-- The bucket 'product-images' needs to be updated to accept video MIME types
-- Go to Supabase Dashboard > Storage > product-images bucket > Settings
-- Add the following MIME types to the allowed list:
-- video/mp4
-- video/quicktime
-- video/x-msvideo
-- video/webm
-- video/3gpp
-- video/x-ms-wmv

-- Alternatively, you can create a new bucket specifically for videos:
-- CREATE BUCKET 'product-videos' WITH (
--   'public' = true,
--   'file_size_limit' = 52428800, -- 50MB limit
--   'allowed_mime_types' = ARRAY['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm', 'video/3gpp', 'video/x-ms-wmv']
-- );

-- Note: This needs to be done through the Supabase Dashboard, not via SQL
