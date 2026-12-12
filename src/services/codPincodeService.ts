// COD Pincode Service
// This service handles checking if Cash on Delivery is allowed for a given pincode

import supabase from "@/constants/supabase";

class CodPincodeService {
  /**
   * Check if Cash on Delivery is allowed for a given pincode
   * @param pincode - The pincode to check (6-digit string)
   * @returns Promise<boolean> - true if COD is allowed, false otherwise
   */
  async checkCodAllowed(pincode: string): Promise<boolean> {
    console.log("🔍 [COD] Checking COD availability for pincode:", pincode);

    try {
      if (!pincode || pincode.trim() === "") {
        console.log("❌ [COD] Empty pincode provided");
        return false;
      }

      if (!supabase) {
        console.error("❌ [COD] Supabase client not initialized");
        return false;
      }

      // Normalize pincode (trim and ensure it's 6 digits)
      const normalizedPincode = pincode.trim();

      console.log(
        "🔍 [COD] Querying database for pincode:",
        normalizedPincode
      );

      // Query the cod_allowed_pincodes table
      const { data, error } = await supabase
        .from("cod_allowed_pincodes")
        .select("id, pincode, active")
        .eq("pincode", normalizedPincode)
        .eq("active", true)
        .maybeSingle(); // Use maybeSingle() to handle empty results gracefully

      console.log("📊 [COD] Database response:", { data, error });

      if (error) {
        console.error("❌ [COD] Database error:", error);
        // On error, default to false (COD not allowed) for safety
        return false;
      }

      if (!data) {
        console.log("❌ [COD] Pincode not found in allowed list");
        return false;
      }

      console.log("✅ [COD] Pincode is allowed for COD:", data);
      return true;
    } catch (error) {
      console.error("❌ [COD] Error checking COD availability:", error);
      // On error, default to false (COD not allowed) for safety
      return false;
    }
  }
}

export const codPincodeService = new CodPincodeService();

