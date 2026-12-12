const { createClient } = require("@supabase/supabase-js");

// Initialize Supabase client
const supabaseUrl = "https://zcfdficqeguqkkqvhxps.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjZmRmaWNxZWd1cWtrcXZoeHBzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ4OTA1MjQsImV4cCI6MjA3MDQ2NjUyNH0.zWhb-hQBi5n3BWs2pqpuWkWF0MJMacke0jNMi6C4B44";
const supabase = createClient(supabaseUrl, supabaseKey);

async function testOrderCreation() {
  console.log("🧪 Testing order creation...");

  try {
    // First, let's check if the orders table exists and what columns it has
    const { data: tableInfo, error: tableError } = await supabase
      .from("orders")
      .select("*")
      .limit(1);

    if (tableError) {
      console.error("❌ Error accessing orders table:", tableError);
      return;
    }

    console.log("✅ Orders table accessible");

    // Check if we can insert a simple order (this will fail due to constraints, but we'll see the error)
    const testOrderData = {
      user_id: "test-user-id",
      product_owner_id: "test-owner-id",
      status: "assigning_delivery",
      payment_method: "cash_on_delivery",
      subtotal: 30,
      delivery_fee: 0,
      discount: 0,
      total_amount: 30,
      delivery_address_id: "test-address-id",
      estimated_delivery_date: new Date().toISOString().split("T")[0],
      notes: "Test order",
      promo_code_id: null,
      payment_status: "pending",
      current_location: "Dubai, U.A.E - Order Processing Center",
      current_latitude: 25.2048,
      current_longitude: 55.2708,
      delivery_person_name: null,
      delivery_person_phone: null,
    };

    console.log("🧪 Attempting to insert test order...");
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([testOrderData])
      .select()
      .single();

    if (orderError) {
      console.error(
        "❌ Order creation error (expected due to constraints):",
        orderError
      );
      console.log("📋 Error details:", {
        code: orderError.code,
        message: orderError.message,
        details: orderError.details,
        hint: orderError.hint,
      });
    } else {
      console.log("✅ Test order created successfully:", order);
    }
  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

testOrderCreation();
