// Quick test to verify notification system
// Run this after setting up the Firebase Server Key

const testNotification = async () => {
  // Replace with your actual values
  const SUPABASE_URL = "YOUR_SUPABASE_URL";
  const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
  const TEST_USER_ID = "YOUR_USER_ID"; // Get this from your app's TestNotifications screen

  try {
    console.log("🧪 Testing notification system...");

    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/send-notification`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: TEST_USER_ID,
          notification: {
            title: "🔔 Test Notification",
            body: "This should actually appear on your device now!",
            data: { test: true, timestamp: new Date().toISOString() },
          },
        }),
      }
    );

    const result = await response.json();

    console.log("📊 Response:", result);

    if (result.success) {
      console.log("✅ SUCCESS! Check your device for the notification");
    } else {
      console.log("❌ FAILED:", result.error);
    }
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  }
};

// Run the test
testNotification();
