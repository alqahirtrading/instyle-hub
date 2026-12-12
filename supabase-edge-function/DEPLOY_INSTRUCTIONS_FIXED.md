# 🚀 Deploy Supabase Edge Function - FIXED VERSION

## ❌ Problem Fixed:

The original version had Firebase Admin SDK import issues. This version uses the **Firebase Legacy API** which is simpler and more reliable.

## 📁 Use This File:

**Copy the contents of `send-notification/index-legacy.ts`** - this version will work!

## 🎯 Step-by-Step Deployment

### Step 1: Deploy the Edge Function

1. **Go to Supabase Dashboard**

   - Visit: https://supabase.com/dashboard
   - Select your project

2. **Create Edge Function**
   - Go to **Edge Functions** in the sidebar
   - Click **Create a new function**
   - Name: `send-notification`
   - **Copy the entire contents of `send-notification/index-legacy.ts`**
   - Paste into the editor
   - Click **Deploy**

### Step 2: Set Environment Variables

**You only need ONE environment variable now:**

1. **Get Firebase Server Key:**

   - Go to Firebase Console → Project Settings → Cloud Messaging
   - Copy the **Server Key** (not the Web API Key)

2. **Set in Supabase:**
   - Go to **Settings** → **Edge Functions**
   - Add this variable:
   ```
   FIREBASE_SERVER_KEY=your_server_key_here
   ```

### Step 3: Update Your App

1. **Replace your FCM service:**

   ```bash
   cp supabase-edge-function/updated-fcm-service.ts src/services/fcmNotificationService.ts
   ```

2. **Make sure you have these environment variables in your app:**
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

### Step 4: Test Everything

1. **Test the Edge Function directly:**

   ```bash
   curl -X POST 'https://your-project-ref.supabase.co/functions/v1/send-notification' \
     -H 'Authorization: Bearer YOUR_ANON_KEY' \
     -H 'Content-Type: application/json' \
     -d '{
       "userId": "test-user-id",
       "notification": {
         "title": "Test Notification",
         "body": "This is a test from Supabase Edge Function"
       }
     }'
   ```

2. **Test from your app:**
   - Run your app
   - Go to TestNotifications screen
   - Enter a user ID that has FCM tokens stored
   - Send a notification

## ✅ What You'll Get:

- **Real push notifications** sent to other devices
- **FREE** - 500,000 function calls/month
- **No server maintenance** - serverless
- **Local notifications** working (already implemented)
- **Multiple devices per user** support

## 🔧 Troubleshooting:

### "FIREBASE_SERVER_KEY environment variable is required"

- Make sure you set the FIREBASE_SERVER_KEY in Supabase Edge Functions settings
- Get the Server Key from Firebase Console → Project Settings → Cloud Messaging

### "No active device tokens found"

- Make sure the user has logged in and FCM tokens are stored
- Check the `device_tokens` table in your database

### "FCM API error"

- Verify your Firebase Server Key is correct
- Make sure your Firebase project has Cloud Messaging enabled

## 📊 Monitoring:

- Check Edge Function logs in Supabase Dashboard
- Monitor function invocations and performance
- Track notification delivery success rates

## 🎉 You're Done!

This version is much simpler and should deploy without issues!
