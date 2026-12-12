// Promo Code Service
// This service handles promo code validation and discount calculations

import { formatCurrency } from "@/constants/functions";
import supabase from "@/constants/supabase";

export interface PromoCode {
  id: string;
  code: string;
  discount: number;
  type: "percentage" | "fixed" | "free_delivery";
  title: string;
  active: boolean;
  status?: "active" | "deleted";
  start_date: string;
  end_date: string;
  description?: string;
  usage_limit?: number;
  usage_count: number;
  min_order_amount?: number;
}

export interface PromoCodeValidationResult {
  valid: boolean;
  promoCode?: PromoCode;
  discountAmount?: number;
  error?: string;
}

export interface DiscountCalculation {
  discountAmount: number;
  deliveryDiscount: number;
  subtotalDiscount: number;
  isFreeDelivery: boolean;
}

export function formatPromoOfferLine(promo: PromoCode): string {
  switch (promo.type) {
    case "percentage":
      return `Up to ${promo.discount}% off`;
    case "fixed":
      return `Up to ${formatCurrency(promo.discount)} off`;
    case "free_delivery":
      return "Free Delivery";
    default:
      return promo.title;
  }
}

function isPromoCurrentlyAvailable(promo: PromoCode, now = new Date()): boolean {
  const startDate = new Date(promo.start_date);
  const endDate = new Date(promo.end_date);
  if (now < startDate || now > endDate) return false;
  if (
    promo.usage_limit != null &&
    promo.usage_limit !== undefined &&
    promo.usage_count >= promo.usage_limit
  ) {
    return false;
  }
  return true;
}

class PromoCodeService {
  // Validate a promo code
  async validatePromoCode(
    code: string,
    subtotal: number
  ): Promise<PromoCodeValidationResult> {
    console.log(
      "🔍 [PROMO] Starting validation for code:",
      code,
      "subtotal:",
      subtotal
    );

    try {
      if (!code || code.trim() === "") {
        console.log("❌ [PROMO] Empty code provided");
        return {
          valid: false,
          error: "Please enter a promo code",
        };
      }

      if (!supabase) {
        console.error("❌ [PROMO] Supabase client not initialized");
        return {
          valid: false,
          error: "Service temporarily unavailable. Please try again.",
        };
      }

      console.log(
        "🔍 [PROMO] Querying database for code:",
        code.toUpperCase().trim()
      );

      // Fetch promo code from database (exclude soft-deleted)
      const { data, error } = await supabase
        .from("promo_codes")
        .select("*")
        .eq("code", code.toUpperCase().trim())
        .eq("active", true)
        .neq("status", "deleted")
        .maybeSingle(); // Use maybeSingle() instead of single() to handle empty results

      console.log("📊 [PROMO] Database response:", { data, error });

      if (error) {
        console.error("❌ [PROMO] Database error:", error);
        return {
          valid: false,
          error: "Failed to validate promo code. Please try again.",
        };
      }

      if (!data) {
        console.log("❌ [PROMO] No promo code found in database");
        return {
          valid: false,
          error: "Invalid promo code",
        };
      }

      const promoCode = data as PromoCode;
      console.log(
        "✅ [PROMO] Found promo code:",
        promoCode.title,
        "Type:",
        promoCode.type
      );

      // Check if promo code is within date range
      const now = new Date();
      const startDate = new Date(promoCode.start_date);
      const endDate = new Date(promoCode.end_date);

      console.log(
        "📅 [PROMO] Date check - Now:",
        now.toISOString(),
        "Start:",
        startDate.toISOString(),
        "End:",
        endDate.toISOString()
      );

      if (now < startDate) {
        console.log("❌ [PROMO] Code not yet active");
        return {
          valid: false,
          error: "This promo code is not yet active",
        };
      }

      if (now > endDate) {
        console.log("❌ [PROMO] Code has expired");
        return {
          valid: false,
          error: "This promo code has expired",
        };
      }

      // Check usage limit
      console.log(
        "📊 [PROMO] Usage check - Current:",
        promoCode.usage_count,
        "Limit:",
        promoCode.usage_limit
      );
      if (
        promoCode.usage_limit !== null &&
        promoCode.usage_limit !== undefined &&
        promoCode.usage_count >= promoCode.usage_limit
      ) {
        console.log("❌ [PROMO] Usage limit exceeded");
        return {
          valid: false,
          error: "This promo code has reached its usage limit",
        };
      }

      // Check minimum order amount
      console.log(
        "💰 [PROMO] Amount check - Subtotal:",
        subtotal,
        "Min required:",
        promoCode.min_order_amount
      );
      if (promoCode.min_order_amount && subtotal < promoCode.min_order_amount) {
        console.log("❌ [PROMO] Minimum order amount not met");
        return {
          valid: false,
          error: `Minimum order amount of ${promoCode.min_order_amount} INR required`,
        };
      }

      // Calculate discount amount
      const discountAmount = this.calculateDiscount(promoCode, subtotal);
      console.log("💸 [PROMO] Calculated discount:", discountAmount);

      console.log("✅ [PROMO] Validation successful!");
      return {
        valid: true,
        promoCode,
        discountAmount,
      };
    } catch (error) {
      console.error("Error validating promo code:", error);
      return {
        valid: false,
        error: "Failed to validate promo code. Please try again.",
      };
    }
  }

  // Calculate discount amount based on promo code type
  calculateDiscount(promoCode: PromoCode, subtotal: number): number {
    switch (promoCode.type) {
      case "percentage":
        return (subtotal * promoCode.discount) / 100;

      case "fixed":
        return Math.min(promoCode.discount, subtotal); // Can't discount more than subtotal

      case "free_delivery":
        return 0; // Free delivery is handled separately

      default:
        return 0;
    }
  }

  // Calculate detailed discount breakdown
  calculateDiscountBreakdown(
    promoCode: PromoCode,
    subtotal: number,
    deliveryFee: number
  ): DiscountCalculation {
    const isFreeDelivery = promoCode.type === "free_delivery";
    let subtotalDiscount = 0;
    let deliveryDiscount = 0;

    if (isFreeDelivery) {
      deliveryDiscount = deliveryFee;
    } else {
      subtotalDiscount = this.calculateDiscount(promoCode, subtotal);
    }

    const discountAmount = subtotalDiscount + deliveryDiscount;

    return {
      discountAmount,
      deliveryDiscount,
      subtotalDiscount,
      isFreeDelivery,
    };
  }

  // Apply promo code to order (increment usage count)
  async applyPromoCode(code: string): Promise<boolean> {
    console.log("🔄 [PROMO] Applying promo code:", code);

    try {
      if (!supabase) {
        console.error("❌ [PROMO] Supabase client not initialized");
        return false;
      }

      // Atomic RPC call handles active/date/usage checks and increment in one DB operation.
      const { data, error } = await supabase.rpc("apply_promo_code_atomic", {
        p_code: code.toUpperCase().trim(),
      });

      if (error) {
        console.error("❌ [PROMO] Error applying promo code atomically:", error);
        return false;
      }

      const result = Array.isArray(data) ? data[0] : data;

      if (!result?.success) {
        console.log(
          "❌ [PROMO] Promo code apply rejected:",
          result?.message ?? "unknown reason"
        );
        return false;
      }

      console.log(
        "✅ [PROMO] Usage count incremented successfully (new count:",
        result.new_usage_count,
        ")"
      );
      return result.success === true;
    } catch (error) {
      console.error("❌ [PROMO] Error applying promo code:", error);
      return false;
    }
  }

  // Active promo codes for homepage display
  async fetchActivePromoCodes(): Promise<PromoCode[]> {
    try {
      if (!supabase) {
        console.error("Supabase client not initialized");
        return [];
      }

      const { data, error } = await supabase
        .from("promo_codes")
        .select(
          "id, code, discount, type, title, active, status, start_date, end_date, description, usage_limit, usage_count, min_order_amount",
        )
        .eq("active", true)
        .neq("status", "deleted")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching active promo codes:", error);
        return [];
      }

      const available = (data as PromoCode[]).filter((promo) =>
        isPromoCurrentlyAvailable(promo)
      );
      console.log(
        `[PROMO] fetchActivePromoCodes: ${available.length} of ${data?.length ?? 0} rows`
      );
      return available;
    } catch (error) {
      console.error("Error fetching active promo codes:", error);
      return [];
    }
  }

  // Get all active promo codes (for admin/merchant use)
  async getActivePromoCodes(): Promise<PromoCode[]> {
    return this.fetchActivePromoCodes();
  }

  async fetchPromoOffersAutoScroll(): Promise<boolean> {
    try {
      if (!supabase) {
        console.error("Supabase client not initialized");
        return false;
      }

      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "get_promo_offers_auto_scroll"
      );

      if (!rpcError && typeof rpcData === "boolean") {
        return rpcData;
      }

      if (rpcError && __DEV__) {
        console.warn(
          "Promo offers RPC unavailable, falling back to table read:",
          rpcError.message
        );
      }

      // Fail fast — do not wait for session; missing table/RPC should not delay UI.
      const { data, error } = await supabase
        .from("promo_offers_settings")
        .select("auto_scroll")
        .eq("singleton_key", true)
        .maybeSingle();

      if (error) {
        if (__DEV__) {
          console.warn("Error fetching promo offers settings:", error.message);
        }
        return false;
      }

      return data?.auto_scroll === true;
    } catch (error) {
      console.error("Error fetching promo offers auto-scroll:", error);
      return false;
    }
  }
}

export const promoCodeService = new PromoCodeService();
