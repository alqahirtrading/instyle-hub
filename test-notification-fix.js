// Test script to verify notification system is working
const { createClient } = require("@supabase/supabase-js");

// Replace with your actual Supabase URL and anon key
const supabaseUrl = "YOUR_SUPABASE_URL";
const supabaseKey = "YOUR_SUPABASE_ANON_KEY";
const supabase = createClient(supabaseUrl, supabaseKey);

async function testNotification() {
  try {
    console.log("🧪 Testing notification system...");

    // Test the edge function directly
    const response = await fetch(
      `${supabaseUrl}/functions/v1/send-notification`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: "test-user-id", // Replace with actual user ID
          notification: {
            title: "🔔 Test Notification",
            body: "This is a test notification from the fixed system!",
            data: { test: true, timestamp: new Date().toISOString() },
          },
        }),
      }
    );

    const result = await response.json();

    if (response.ok) {
      console.log("✅ Notification sent successfully!");
      console.log("📊 Results:", {
        success: result.success,
        successCount: result.successCount,
        failureCount: result.failureCount,
        tokensCount: result.tokensCount,
      });

      if (result.results) {
        result.results.forEach((r, index) => {
          console.log(
            `📱 Token ${index + 1}: ${r.success ? "✅ Success" : "❌ Failed"}`
          );
          if (r.error) console.log(`   Error: ${r.error}`);
        });
      }
    } else {
      console.error("❌ Notification failed:", result);
    }
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  }
}

// Run the test
testNotification();
