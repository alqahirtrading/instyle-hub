# 🚀 Deploy Supabase Edge Function - Complete Guide

## 📁 What's in this folder:

- `send-notification/index.ts` - The Edge Function code
- `updated-fcm-service.ts` - Updated FCM service for your app
- `firebase-credentials-setup.md` - How to get Firebase credentials
- `README.md` - Quick setup guide

## 🎯 Step-by-Step Deployment

### Step 1: Deploy the Edge Function

1. **Go to Supabase Dashboard**

   - Visit: https://supabase.com/dashboard
   - Select your project

2. **Create Edge Function**
   - Go to **Edge Functions** in the sidebar
   - Click **Create a new function**
   - Name: `send-notification`
   - Copy the entire contents of `send-notification/index.ts`
   - Paste into the editor
   - Click **Deploy**

### Step 2: Set Firebase Credentials

1. **Get Firebase Service Account** (see `firebase-credentials-setup.md` for details)

   - Go to Firebase Console → Project Settings → Service Accounts
   - Generate new private key
   - Download the JSON file

2. **Set Environment Variables in Supabase**
   - Go to **Settings** → **Edge Functions**
   - Add these variables:

```
FIREBASE_PRIVATE_KEY_ID=your_private_key_id_from_json
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour_private_key_from_json\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@instyle-e30b5.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=your_client_id_from_json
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

### "No active device tokens found"

- Make sure the user has logged in and FCM tokens are stored
- Check the `device_tokens` table in your database

### "Firebase Admin SDK error"

- Verify your Firebase service account credentials
- Make sure all environment variables are set correctly

### "CORS error"

- The function includes CORS headers
- Make sure you're using the correct Supabase URL

## 📊 Monitoring:

- Check Edge Function logs in Supabase Dashboard
- Monitor function invocations and performance
- Track notification delivery success rates

## 🎉 You're Done!

Once deployed, your app will be able to send real push notifications to other devices using the Supabase Edge Function!
