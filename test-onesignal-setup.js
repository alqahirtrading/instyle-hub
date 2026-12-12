// Simple test to verify OneSignal setup
console.log("🧪 Testing OneSignal Setup...");

// Test 1: Check if OneSignal package is available
try {
  const OneSignal = require("react-native-onesignal");
  console.log("✅ OneSignal package found");

  if (OneSignal.default) {
    console.log("✅ OneSignal.default is available");
  } else {
    console.log("❌ OneSignal.default is undefined");
  }
} catch (error) {
  console.log("❌ OneSignal package not found:", error.message);
}

// Test 2: Check if we can import dynamically
async function testDynamicImport() {
  try {
    const OneSignal = await import("react-native-onesignal");
    console.log("✅ Dynamic import successful");

    if (OneSignal.default) {
      console.log("✅ OneSignal.default available in dynamic import");
    } else {
      console.log("❌ OneSignal.default undefined in dynamic import");
    }
  } catch (error) {
    console.log("❌ Dynamic import failed:", error.message);
  }
}

testDynamicImport();

console.log("🎯 OneSignal setup test complete");
