-- Fix Video Storage RLS Policies
-- Run this in Supabase SQL Editor to fix the "new row violates row-level security policy" error

-- First, check if the product-videos bucket exists
-- If not, create it
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-videos',
  'product-videos',
  true,
  52428800, -- 50MB limit
  ARRAY[
    'video/mp4',
    'video/quicktime', 
    'video/x-msvideo',
    'video/webm',
    'video/3gpp',
    'video/x-ms-wmv',
    'video/avi',
    'video/x-flv'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can upload their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Videos are publicly viewable" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own videos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own videos" ON storage.objects;

-- Create RLS policies for video storage
-- Policy 1: Allow authenticated users to upload videos
CREATE POLICY "Users can upload their own videos" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'product-videos' AND 
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 2: Allow everyone to view videos
CREATE POLICY "Videos are publicly viewable" ON storage.objects
FOR SELECT USING (bucket_id = 'product-videos');

-- Policy 3: Allow users to update their own videos
CREATE POLICY "Users can update their own videos" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'product-videos' AND 
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 4: Allow users to delete their own videos
CREATE POLICY "Users can delete their own videos" ON storage.objects
FOR DELETE USING (
  bucket_id = 'product-videos' AND 
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Alternative: If you want to use the existing product-images bucket for videos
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
