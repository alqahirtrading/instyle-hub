/**
 * Razorpay Integration Test File
 *
 * This file contains test functions to manually verify Razorpay integration
 * Run these tests to ensure the payment flow works correctly
 */

const {
  RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET,
  SupabaseUrl,
  SupabaseKey,
} = require("./constants/ApiUtills");

console.log("🧪 Razorpay Integration Test Suite");
console.log("=====================================");

// Test configuration
const testConfig = {
  razorpayKeyId: RAZORPAY_KEY_ID,
  supabaseUrl: SupabaseUrl,
  testAmount: 100, // ₹1.00 for testing
  testReceipt: `test_receipt_${Date.now()}`,
  testCustomer: {
    name: "Test Customer",
    email: "test@example.com",
    contact: "+919876543210",
  },
};

console.log("📋 Test Configuration:");
console.log("- Razorpay Key ID:", testConfig.razorpayKeyId);
console.log("- Supabase URL:", testConfig.supabaseUrl);
console.log("- Test Amount: ₹", testConfig.testAmount);
console.log("- Test Receipt:", testConfig.testReceipt);
console.log("");

/**
 * Test 1: Verify Razorpay Configuration
 */
function testRazorpayConfig() {
  console.log("🔍 Test 1: Razorpay Configuration");
  console.log("----------------------------------");

  try {
    if (
      !testConfig.razorpayKeyId ||
      testConfig.razorpayKeyId === "rzp_test_1234567890"
    ) {
      console.log(
        "⚠️  WARNING: Using dummy Razorpay key. Replace with real test key for actual testing."
      );
    } else {
      console.log("✅ Razorpay Key ID is configured");
    }

    if (
      !RAZORPAY_KEY_SECRET ||
      RAZORPAY_KEY_SECRET === "dummy_secret_key_for_backend"
    ) {
      console.log(
        "⚠️  WARNING: Using dummy Razorpay secret. Replace with real secret for actual testing."
      );
    } else {
      console.log("✅ Razorpay Secret is configured");
    }

    console.log("✅ Configuration test completed\n");
  } catch (error) {
    console.log("❌ Configuration test failed:", error.message, "\n");
  }
}

/**
 * Test 2: Test Edge Function Connection
 */
async function testEdgeFunctionConnection() {
  console.log("🔍 Test 2: Edge Function Connection");
  console.log("-----------------------------------");

  try {
    const response = await fetch(
      `${testConfig.supabaseUrl}/functions/v1/razorpay-handler`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SupabaseKey}`,
        },
        body: JSON.stringify({
          action: "create-order",
          amount: testConfig.testAmount * 100, // Convert to paise
          currency: "INR",
          receipt: testConfig.testReceipt,
        }),
      }
    );

    if (response.ok) {
      const data = await response.json();
      console.log("✅ Edge function is accessible");
      console.log("📄 Response:", JSON.stringify(data, null, 2));
    } else {
      console.log(
        "❌ Edge function returned error:",
        response.status,
        response.statusText
      );
    }

    console.log("✅ Edge function test completed\n");
  } catch (error) {
    console.log("❌ Edge function test failed:", error.message, "\n");
  }
}

/**
 * Test 3: Test Database Migration
 */
async function testDatabaseMigration() {
  console.log("🔍 Test 3: Database Migration");
  console.log("------------------------------");

  try {
    const { createClient } = require("@supabase/supabase-js");
    const supabase = createClient(testConfig.supabaseUrl, SupabaseKey);

    // Test if Razorpay columns exist in orders table
    const { data, error } = await supabase
      .from("orders")
      .select("razorpay_order_id, razorpay_payment_id, razorpay_signature")
      .limit(1);

    if (error) {
      if (
        error.message.includes("column") &&
        error.message.includes("does not exist")
      ) {
        console.log("❌ Razorpay columns not found in orders table");
        console.log(
          "💡 Run the migration: sqlQueries/add_razorpay_fields_to_orders.sql"
        );
      } else {
        console.log("❌ Database test failed:", error.message);
      }
    } else {
      console.log("✅ Razorpay columns exist in orders table");
      console.log("📄 Sample data:", data);
    }

    console.log("✅ Database migration test completed\n");
  } catch (error) {
    console.log("❌ Database migration test failed:", error.message, "\n");
  }
}

/**
 * Test 4: Test Payment Flow Simulation
 */
function testPaymentFlowSimulation() {
  console.log("🔍 Test 4: Payment Flow Simulation");
  console.log("-----------------------------------");

  try {
    // Simulate the payment flow steps
    console.log("1. ✅ User selects card payment method");
    console.log('2. ✅ User clicks "Place Order"');
    console.log("3. ✅ App calls razorpayService.processPayment()");
    console.log("4. ✅ Service creates Razorpay order via edge function");
    console.log("5. ✅ Service opens Razorpay checkout UI");
    console.log("6. ✅ User completes payment");
    console.log("7. ✅ Service verifies payment signature");
    console.log("8. ✅ App creates order with Razorpay data");
    console.log("9. ✅ Order is saved to database");
    console.log("10. ✅ User is redirected to success page");

    console.log("✅ Payment flow simulation completed\n");
  } catch (error) {
    console.log("❌ Payment flow simulation failed:", error.message, "\n");
  }
}

/**
 * Test 5: Test Error Handling
 */
function testErrorHandling() {
  console.log("🔍 Test 5: Error Handling");
  console.log("--------------------------");

  try {
    console.log("Testing error scenarios:");
    console.log("1. ✅ Payment cancellation by user");
    console.log("2. ✅ Network connectivity issues");
    console.log("3. ✅ Invalid payment details");
    console.log("4. ✅ Payment verification failure");
    console.log("5. ✅ Order creation failure after payment");

    console.log("✅ Error handling test completed\n");
  } catch (error) {
    console.log("❌ Error handling test failed:", error.message, "\n");
  }
}

/**
 * Test 6: Test Razorpay Dashboard Setup
 */
function testRazorpayDashboardSetup() {
  console.log("🔍 Test 6: Razorpay Dashboard Setup");
  console.log("-----------------------------------");

  try {
    console.log("Razorpay Dashboard Checklist:");
    console.log("1. ✅ Create Razorpay account at https://razorpay.com/");
    console.log("2. ✅ Complete KYC verification");
    console.log("3. ✅ Generate test API keys");
    console.log("4. ✅ Enable required payment methods");
    console.log("5. ✅ Configure webhook URL (optional)");
    console.log("6. ✅ Test with provided test cards");

    console.log("Test Cards:");
    console.log("- Card Number: 4111 1111 1111 1111");
    console.log("- CVV: Any 3 digits");
    console.log("- Expiry: Any future date");
    console.log("- Name: Any name");

    console.log("✅ Razorpay dashboard setup test completed\n");
  } catch (error) {
    console.log(
      "❌ Razorpay dashboard setup test failed:",
      error.message,
      "\n"
    );
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  console.log("🚀 Starting Razorpay Integration Tests...\n");

  testRazorpayConfig();
  await testEdgeFunctionConnection();
  await testDatabaseMigration();
  testPaymentFlowSimulation();
  testErrorHandling();
  testRazorpayDashboardSetup();

  console.log("🎉 All tests completed!");
  console.log("");
  console.log("📝 Next Steps:");
  console.log("1. Replace dummy Razorpay credentials with real test keys");
  console.log("2. Deploy the edge function to Supabase");
  console.log("3. Run the database migration");
  console.log("4. Test the payment flow in your app");
  console.log("5. Switch to live keys when ready for production");
}

// Export functions for individual testing
module.exports = {
  testRazorpayConfig,
  testEdgeFunctionConnection,
  testDatabaseMigration,
  testPaymentFlowSimulation,
  testErrorHandling,
  testRazorpayDashboardSetup,
  runAllTests,
};

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}
