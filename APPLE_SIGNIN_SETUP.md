# Apple Sign-In Setup Guide

## Current Issue

The Apple Sign-In modal appears but fails with "The authorization attempt failed for an unknown reason". This is a configuration issue.

## Required Setup Steps

### 1. Apple Developer Account Setup

1. **Go to Apple Developer Console**: https://developer.apple.com/account/
2. **Navigate to Certificates, Identifiers & Profiles**
3. **Create/Configure App ID**:
   - Bundle ID: `com.instylehub` (must match your app.json)
   - Enable "Sign In with Apple" capability
4. **Create Service ID**:
   - Identifier: `com.instylehub.signin` (or similar)
   - Enable "Sign In with Apple"
   - Configure domains and redirect URLs:
     - Primary App ID: `com.instylehub`
     - Domains: Your Supabase domain (e.g., `zcfdficqeguqkkqvhxps.supabase.co`)
     - Redirect URLs: `https://zcfdficqeguqkkqvhxps.supabase.co/auth/v1/callback`

### 2. Supabase Configuration

1. **Go to your Supabase Dashboard**
2. **Navigate to Authentication > Providers**
3. **Enable Apple Provider**:
   - Client ID: Your Service ID from Apple (e.g., `com.instylehub.signin`)
   - Client Secret: Generate this in Apple Developer Console
   - Redirect URL: `https://zcfdficqeguqkkqvhxps.supabase.co/auth/v1/callback`

### 3. Apple Developer Console - Service ID Configuration

1. **Create/Edit Service ID**:
   - Identifier: `com.instylehub.signin`
   - Description: "Instyle Hub Sign In"
   - Primary App ID: `com.instylehub`
2. **Configure Sign In with Apple**:
   - Domains: `zcfdficqeguqkkqvhxps.supabase.co`
   - Return URLs: `https://zcfdficqeguqkkqvhxps.supabase.co/auth/v1/callback`

### 4. Generate Apple Client Secret

1. **In Apple Developer Console**:
   - Go to Keys section
   - Create a new key with "Sign In with Apple" enabled
   - Download the `.p8` file
   - Note the Key ID and Team ID
2. **Generate JWT Token** (you can use online tools or create a script):
   ```javascript
   // Example JWT payload
   {
     "iss": "YOUR_TEAM_ID",
     "iat": Math.floor(Date.now() / 1000),
     "exp": Math.floor(Date.now() / 1000) + 86400 * 180, // 6 months
     "aud": "https://appleid.apple.com",
     "sub": "com.instylehub.signin"
   }
   ```

### 5. Update Supabase Configuration

In your Supabase dashboard:

- **Apple Client ID**: `com.instylehub.signin`
- **Apple Client Secret**: The JWT token you generated
- **Apple Redirect URL**: `https://zcfdficqeguqkkqvhxps.supabase.co/auth/v1/callback`

### 6. Test Configuration

After completing the above steps:

1. **Restart your app**
2. **Try Apple Sign-In again**
3. **Check Supabase logs** for any authentication errors

## Common Issues & Solutions

### Issue: "Invalid client" error

**Solution**: Check that your Service ID matches exactly in both Apple Developer Console and Supabase

### Issue: "Invalid redirect URI" error

**Solution**: Ensure the redirect URL in Apple Developer Console matches your Supabase callback URL exactly

### Issue: "Invalid request" error

**Solution**: Verify your Bundle ID matches between app.json and Apple Developer Console

### Issue: Still getting "authorization attempt failed"

**Solution**:

1. Double-check all URLs are HTTPS
2. Ensure Apple Sign-In is enabled for your App ID
3. Verify the Service ID configuration
4. Check that your app's Bundle ID is correct

## Verification Checklist

- [ ] Apple App ID has "Sign In with Apple" enabled
- [ ] Service ID is created and configured
- [ ] Service ID has correct domains and redirect URLs
- [ ] Supabase has Apple provider enabled
- [ ] Supabase has correct Client ID and Secret
- [ ] Bundle ID matches in app.json and Apple Developer Console
- [ ] All URLs use HTTPS

## Next Steps

1. Complete the Apple Developer Console setup
2. Configure Supabase with the correct credentials
3. Test the Apple Sign-In flow
4. If issues persist, check Supabase logs for specific error messages

## Alternative: Use OAuth Flow Instead

If native Apple Sign-In continues to have issues, you can fall back to the OAuth flow by reverting the changes in `src/services/socialAuth.ts` to use the browser-based approach.
