# Supabase Edge Function - Push Notifications

This folder contains a ready-to-deploy Supabase Edge Function for sending real push notifications using Firebase Cloud Messaging (FCM).

## 🚀 Quick Deploy Instructions

### Step 1: Copy to Supabase Dashboard

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Go to **Edge Functions** in the sidebar
4. Click **Create a new function**
5. Name it: `send-notification`
6. Copy the contents of `send-notification/index.ts` into the editor
7. Click **Deploy**

### Step 2: Set Environment Variables

In your Supabase Dashboard, go to **Settings > Edge Functions** and add these environment variables:

```
FIREBASE_PRIVATE_KEY_ID=your_private_key_id_here
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour_private_key_here\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=your_service_account_email@instyle-e30b5.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=your_client_id_here
```

### Step 3: Get Firebase Credentials

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: `instyle-e30b5`
3. Go to **Project Settings > Service Accounts**
4. Click **Generate new private key**
5. Download the JSON file
6. Extract the values from the JSON and add them to Supabase environment variables

### Step 4: Test the Function

```bash
curl -X POST 'https://your-project-ref.supabase.co/functions/v1/send-notification' \
  -H 'Authorization: Bearer YOUR_ANON_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "userId": "user-uuid-here",
    "notification": {
      "title": "Test Notification",
      "body": "This is a test from Supabase Edge Function",
      "data": {"test": true}
    }
  }'
```

## 📱 Frontend Integration

Update your FCM service to use the Edge Function:

```typescript
// In your FCM service
public async sendPushNotification(
  userId: string,
  payload: FCMNotificationPayload
): Promise<void> {
  try {
    const response = await fetch(
      `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/send-notification`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          notification: {
            title: payload.title,
            body: payload.body,
            data: payload.data || {}
          }
        })
      }
    );

    if (response.ok) {
      const result = await response.json();
      console.log('Notification sent successfully:', result);
      Alert.alert('Success', `Notification sent to ${result.tokensCount} device(s)!`);
    } else {
      const errorData = await response.json();
      Alert.alert('Error', errorData.error || 'Failed to send notification');
    }
  } catch (error) {
    console.error('Error sending notification:', error);
    Alert.alert('Error', 'Failed to send notification');
  }
}
```

## ✅ Benefits

- **FREE**: 500,000 function invocations/month
- **Real push notifications** to other devices
- **No server maintenance** - serverless
- **Integrated** with your existing Supabase setup
- **Scalable** - handles multiple devices per user

## 🔧 Troubleshooting

### Common Issues:

1. **"No active device tokens found"**

   - Make sure the user has logged in and FCM tokens are stored
   - Check the `device_tokens` table in your database

2. **"Firebase Admin SDK error"**

   - Verify your Firebase service account credentials
   - Make sure all environment variables are set correctly

3. **"CORS error"**
   - The function includes CORS headers, but make sure you're using the correct Supabase URL

### Debug:

Check the Edge Function logs in your Supabase Dashboard under **Edge Functions > send-notification > Logs**.
