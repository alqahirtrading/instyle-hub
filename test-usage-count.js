const { createClient } = require("@supabase/supabase-js");

// Initialize Supabase client
const supabaseUrl = "https://zcfdficqeguqkkqvhxps.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjZmRmaWNxZWd1cWtrcXZoeHBzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ4OTA1MjQsImV4cCI6MjA3MDQ2NjUyNH0.zWhb-hQBi5n3BWs2pqpuWkWF0MJMacke0jNMi6C4B44";
const supabase = createClient(supabaseUrl, supabaseKey);

async function testUsageCountIncrement() {
  console.log("🧪 Testing usage count increment...");

  try {
    // First, get current usage count
    const { data: beforeData, error: beforeError } = await supabase
      .from("promo_codes")
      .select("usage_count")
      .eq("code", "FREEDELIVERY")
      .single();

    if (beforeError) {
      console.error("❌ Error fetching before data:", beforeError);
      return;
    }

    console.log("📊 Current usage count:", beforeData.usage_count);

    // Increment usage count
    const { error: updateError } = await supabase
      .from("promo_codes")
      .update({
        usage_count: beforeData.usage_count + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("code", "FREEDELIVERY");

    if (updateError) {
      console.error("❌ Error updating usage count:", updateError);
      return;
    }

    console.log("✅ Usage count incremented successfully");

    // Verify the increment
    const { data: afterData, error: afterError } = await supabase
      .from("promo_codes")
      .select("usage_count")
      .eq("code", "FREEDELIVERY")
      .single();

    if (afterError) {
      console.error("❌ Error fetching after data:", afterError);
      return;
    }

    console.log("📊 New usage count:", afterData.usage_count);
    console.log("🎉 Test completed successfully!");
  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

testUsageCountIncrement();
