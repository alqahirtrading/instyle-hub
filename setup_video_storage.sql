-- Setup video storage bucket for product videos
-- This script should be run in the Supabase Dashboard

-- 1. Create a new storage bucket for videos
-- Go to Supabase Dashboard > Storage > Create Bucket
-- Bucket Name: product-videos
-- Public: true
-- File Size Limit: 52428800 (50MB)
-- Allowed MIME Types: 
--   video/mp4
--   video/quicktime
--   video/x-msvideo
--   video/webm
--   video/3gpp
--   video/x-ms-wmv
--   video/avi
--   video/x-flv

-- 2. Set up RLS policies for the video bucket
-- The following policies should be created in Supabase Dashboard > Authentication > Policies

-- Policy 1: Allow authenticated users to upload videos
-- CREATE POLICY "Users can upload their own videos" ON storage.objects
-- FOR INSERT WITH CHECK (
--   bucket_id = 'product-videos' AND 
--   auth.uid()::text = (storage.foldername(name))[1]
-- );

-- Policy 2: Allow everyone to view videos
-- CREATE POLICY "Videos are publicly viewable" ON storage.objects
-- FOR SELECT USING (bucket_id = 'product-videos');

-- Policy 3: Allow users to update their own videos
-- CREATE POLICY "Users can update their own videos" ON storage.objects
-- FOR UPDATE USING (
--   bucket_id = 'product-videos' AND 
--   auth.uid()::text = (storage.foldername(name))[1]
-- );

-- Policy 4: Allow users to delete their own videos
-- CREATE POLICY "Users can delete their own videos" ON storage.objects
-- FOR DELETE USING (
--   bucket_id = 'product-videos' AND 
--   auth.uid()::text = (storage.foldername(name))[1]
-- );

-- Note: These policies need to be created through the Supabase Dashboard
-- under Storage > product-videos bucket > Policies
