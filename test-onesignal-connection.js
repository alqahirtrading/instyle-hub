// Test OneSignal connection and subscription
const testOneSignalConnection = async () => {
  console.log("🧪 Testing OneSignal Connection...");
  console.log("App ID: 1551134c-e12c-46e2-9098-cba7242c8983");

  try {
    // Test if we can make a request to OneSignal API
    const response = await fetch(
      "https://onesignal.com/api/v1/apps/1551134c-e12c-46e2-9098-cba7242c8983",
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    if (response.ok) {
      console.log("✅ OneSignal App ID is valid");
    } else {
      console.log("❌ OneSignal App ID validation failed");
    }
  } catch (error) {
    console.log("❌ OneSignal connection test failed:", error.message);
  }

  console.log("🎯 Next steps:");
  console.log("1. Run your app: npm start");
  console.log("2. Go to TestOneSignalNotifications screen");
  console.log("3. Check that Player ID is displayed");
  console.log("4. Send a test notification");
  console.log("5. You should receive it!");

  console.log(
    "📱 The 'no subscribed users' message is normal for a new OneSignal app!"
  );
  console.log(
    "Once you test the system, you'll see users in the OneSignal dashboard."
  );
};

testOneSignalConnection();
