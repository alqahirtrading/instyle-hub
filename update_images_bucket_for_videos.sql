-- Update existing product-images bucket to accept video files
-- This script can be run in Supabase SQL Editor

-- Update the existing bucket to allow video MIME types
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'image/jpeg',
  'image/png', 
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
  'video/3gpp',
  'video/x-ms-wmv',
  'video/avi',
  'video/x-flv'
]
WHERE id = 'product-images';

-- Update file size limit to accommodate videos (50MB)
UPDATE storage.buckets 
SET file_size_limit = 52428800
WHERE id = 'product-images';
