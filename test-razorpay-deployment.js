#!/usr/bin/env node

/**
 * Test script to verify Razorpay edge function deployment
 */

const SUPABASE_URL = "https://zcfdficqeguqkkqvhxps.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjZmRmaWNxZWd1cWtrcXZoeHBzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ4OTA1MjQsImV4cCI6MjA3MDQ2NjUyNH0.zWhb-hQBi5n3BWs2pqpuWkWF0MJMacke0jNMi6C4B44";

async function testRazorpayFunction() {
  console.log("🧪 Testing Razorpay Edge Function...");

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/smart-worker`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        action: "create-order",
        amount: 13000, // 130 INR in paise
        currency: "INR",
        receipt: "test_receipt_123",
      }),
    });

    const result = await response.json();

    if (response.ok) {
      console.log("✅ Razorpay function is working!");
      console.log("📋 Response:", JSON.stringify(result, null, 2));
    } else {
      console.log("❌ Function returned error:");
      console.log("📋 Status:", response.status);
      console.log("📋 Response:", JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.log("❌ Error testing function:", error.message);
  }
}

// Run the test
testRazorpayFunction();
