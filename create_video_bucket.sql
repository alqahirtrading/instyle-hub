-- Create video storage bucket for product videos
-- This script can be run in Supabase SQL Editor

-- Create the video storage bucket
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
);

-- Create RLS policies for the video bucket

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
