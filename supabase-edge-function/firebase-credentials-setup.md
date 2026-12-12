# Firebase Credentials Setup

## Step-by-Step Guide to Get Firebase Service Account Credentials

### 1. Go to Firebase Console

- Visit: https://console.firebase.google.com/
- Select your project: **instyle-e30b5**

### 2. Navigate to Service Accounts

- Click the gear icon (⚙️) in the top left
- Select **Project Settings**
- Go to the **Service Accounts** tab

### 3. Generate New Private Key

- Click **Generate new private key**
- A JSON file will be downloaded
- **Keep this file secure!**

### 4. Extract the Required Values

From the downloaded JSON file, extract these values:

```json
{
  "type": "service_account",
  "project_id": "instyle-e30b5",
  "private_key_id": "YOUR_PRIVATE_KEY_ID_HERE",
  "private_key": "-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n",
  "client_email": "firebase-adminsdk-xxxxx@instyle-e30b5.iam.gserviceaccount.com",
  "client_id": "YOUR_CLIENT_ID_HERE",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-xxxxx%40instyle-e30b5.iam.gserviceaccount.com"
}
```

### 5. Set Environment Variables in Supabase

Go to your Supabase Dashboard:

1. **Settings** > **Edge Functions**
2. Add these environment variables:

```
FIREBASE_PRIVATE_KEY_ID=your_private_key_id_from_json
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour_private_key_from_json\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@instyle-e30b5.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=your_client_id_from_json
```

### 6. Important Notes

- **Keep the quotes** around the private key
- **Keep the newlines** in the private key (use `\n` in the environment variable)
- **Don't share** these credentials publicly
- **The private key** should start with `-----BEGIN PRIVATE KEY-----` and end with `-----END PRIVATE KEY-----`

### 7. Test the Setup

After setting up the credentials, test the function:

```bash
curl -X POST 'https://your-project-ref.supabase.co/functions/v1/send-notification' \
  -H 'Authorization: Bearer YOUR_ANON_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "userId": "test-user-id",
    "notification": {
      "title": "Test",
      "body": "Testing Firebase credentials"
    }
  }'
```

If successful, you should see a response like:

```json
{
  "success": true,
  "message": "Notification sent successfully",
  "successCount": 1,
  "failureCount": 0,
  "tokensCount": 1
}
```
