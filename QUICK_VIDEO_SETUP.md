# Quick Video Setup Guide

## The Issue

You're getting "Bucket not found" error because the `product-videos` bucket doesn't exist yet.

## Solution Options

### Option 1: Create Dedicated Video Bucket (Recommended)

1. Go to **Supabase Dashboard** → **SQL Editor**
2. Copy and paste the contents of `create_video_bucket.sql`
3. Click **Run** to execute the script
4. This creates a dedicated `product-videos` bucket with proper RLS policies

### Option 2: Update Existing Images Bucket (Simpler)

1. Go to **Supabase Dashboard** → **SQL Editor**
2. Copy and paste the contents of `update_images_bucket_for_videos.sql`
3. Click **Run** to execute the script
4. This allows videos in the existing `product-images` bucket

## What Each Option Does

**Option 1 (create_video_bucket.sql):**

- Creates new `product-videos` bucket
- Sets 50MB file size limit
- Allows video MIME types (mp4, quicktime, etc.)
- Creates RLS policies for security
- Videos stored separately from images

**Option 2 (update_images_bucket_for_videos.sql):**

- Updates existing `product-images` bucket
- Adds video MIME types to allowed list
- Increases file size limit to 50MB
- Videos stored with images (simpler)

## Recommendation

Use **Option 1** for better organization, or **Option 2** for simplicity.

## After Setup

Once you run either script, video uploads should work immediately. The app already has fallback logic to handle missing buckets.
