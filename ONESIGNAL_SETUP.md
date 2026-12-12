# 🚀 OneSignal Setup Guide

## ✅ Why OneSignal is Better Than Firebase FCM

- **No complex JWT signing** - Simple API key authentication
- **Better delivery rates** - 99%+ delivery rates
- **Free tier** - 10,000 subscribers free
- **Better analytics** - Open rates, click rates, delivery stats
- **Easier setup** - No Firebase Admin SDK complexity
- **Better documentation** - Clear, simple API
- **Cross-platform** - Works great with React Native

## 📱 Step 1: Create OneSignal Account

1. **Go to OneSignal.com**

   - Visit: https://onesignal.com
   - Sign up for free account
   - Create a new app

2. **Get Your Credentials**
   - **App ID**: Found in Settings → Keys & IDs
   - **REST API Key**: Found in Settings → Keys & IDs

## 🔧 Step 2: Install OneSignal React Native

```bash
npm install react-native-onesignal
```

For Expo:

```bash
npx expo install react-native-onesignal
```

## 🚀 Step 3: Deploy OneSignal Edge Function

1. **Go to Supabase Dashboard**

   - Visit: https://supabase.com/dashboard
   - Select your project
   - Go to **Edge Functions**

2. **Create/Update Edge Function**

   - Name: `send-notification`
   - Copy the contents of `supabase-edge-function/send-notification/index-onesignal.ts`
   - Paste into the editor
   - Click **Deploy**

3. **Set Environment Variables**
   - Go to **Settings** → **Edge Functions**
   - Add these variables:
   ```
   ONESIGNAL_APP_ID=your_app_id_here
   ONESIGNAL_API_KEY=your_rest_api_key_here
   ```

## 📱 Step 4: Update Your React Native App

### 4.1: Initialize OneSignal in App Component

```typescript
// In your main App component or _layout.tsx
import { OneSignalSetup } from "./src/services/oneSignalSetup";

export default function App() {
  useEffect(() => {
    // Initialize OneSignal
    OneSignalSetup.initialize();
  }, []);

  // ... rest of your app
}
```

### 4.2: Update Your Notification Service

Replace your FCM service with OneSignal:

```typescript
// Replace fcmNotificationService with oneSignalNotificationService
import { oneSignalNotificationService } from "./src/services/oneSignalNotificationService";

// Use in your components
await oneSignalNotificationService.sendPushNotification(userId, {
  title: "Test Notification",
  body: "This is sent via OneSignal!",
  data: { test: true },
});
```

### 4.3: Update Test Screen

Use the new `TestOneSignalNotifications.tsx` screen instead of the old FCM test screen.

## 🧪 Step 5: Test the System

1. **Run your app**
2. **Go to TestOneSignalNotifications screen**
3. **Check that OneSignal Player ID is displayed**
4. **Send a test notification**
5. **You should receive the notification!**

## 📊 Step 6: Monitor Notifications

- **OneSignal Dashboard**: View delivery stats, open rates
- **Supabase Edge Function Logs**: Check for errors
- **App Logs**: Monitor OneSignal initialization

## 🔧 Troubleshooting

### "OneSignal credentials not configured"

- Make sure you set `ONESIGNAL_APP_ID` and `ONESIGNAL_API_KEY` in Supabase Edge Functions

### "No active device tokens found"

- Make sure OneSignal is initialized in your app
- Check that the user has logged in
- Verify OneSignal Player ID is being saved to database

### "OneSignal API Error"

- Verify your OneSignal App ID and REST API Key are correct
- Check OneSignal dashboard for any account issues

## 🎉 Benefits You'll Get

- **Real push notifications** sent reliably
- **Better delivery rates** than FCM
- **Free tier** - 10,000 subscribers
- **Analytics** - Open rates, click rates
- **No server maintenance** - serverless
- **Multiple devices per user** support
- **Cross-platform** notifications

## 📈 Next Steps

1. **Set up OneSignal tags** for user segmentation
2. **Configure notification templates** in OneSignal dashboard
3. **Set up notification scheduling** for marketing campaigns
4. **Monitor analytics** to improve engagement

## 🆘 Need Help?

- **OneSignal Docs**: https://documentation.onesignal.com/
- **React Native Guide**: https://documentation.onesignal.com/docs/react-native-sdk
- **Supabase Edge Functions**: https://supabase.com/docs/guides/functions

This setup is much simpler and more reliable than Firebase FCM!
