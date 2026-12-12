#!/bin/bash

# Deploy Razorpay Edge Function to Supabase
# This script helps deploy the razorpay-handler function

echo "🚀 Deploying Razorpay Edge Function..."

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not found. Installing..."
    npm install -g supabase
fi

# Login to Supabase (you'll need to do this manually)
echo "🔐 Please login to Supabase first:"
echo "Run: supabase login"
echo "Then run this script again."
echo ""

# Alternative: Manual deployment instructions
echo "📋 MANUAL DEPLOYMENT INSTRUCTIONS:"
echo "=================================="
echo ""
echo "1. Go to Supabase Dashboard: https://supabase.com/dashboard"
echo "2. Select your project: zcfdficqeguqkkqvhxps"
echo "3. Navigate to Edge Functions in the sidebar"
echo "4. Click 'Create a new function'"
echo "5. Function name: razorpay-handler"
echo "6. Copy the contents of supabase/functions/razorpay-handler/index.ts"
echo "7. Paste into the editor"
echo "8. Click Deploy"
echo ""
echo "9. Set Environment Variables (optional):"
echo "   - Go to Settings → Edge Functions"
echo "   - Add these variables:"
echo "     RAZORPAY_KEY_ID=rzp_test_RW5fHDLVKslG2O"
echo "     RAZORPAY_KEY_SECRET=O8NS1QleAvOXI6Q3X2LUj3uh"
echo ""
echo "10. Test the function:"
echo "    Run: node test-razorpay-deployment.js"
echo ""
echo "✅ After deployment, your Razorpay integration will work with real API calls!"
