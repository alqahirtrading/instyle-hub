import {
  DiscountCalculation,
  PromoCode,
  promoCodeService,
  PromoCodeValidationResult,
} from "@/src/services/promoCodeService";
import { useCallback, useState } from "react";

export interface PromoCodeState {
  code: string;
  isValid: boolean;
  isLoading: boolean;
  error: string | null;
  promoCode: PromoCode | null;
  discountAmount: number;
  discountBreakdown: DiscountCalculation | null;
}

export const usePromoCode = () => {
  const [state, setState] = useState<PromoCodeState>({
    code: "",
    isValid: false,
    isLoading: false,
    error: null,
    promoCode: null,
    discountAmount: 0,
    discountBreakdown: null,
  });

  const validatePromoCode = useCallback(
    async (code: string, subtotal: number) => {
      console.log("🎯 [HOOK] validatePromoCode called with:", {
        code,
        subtotal,
      });

      if (!code || code.trim() === "") {
        console.log("❌ [HOOK] Empty code, clearing state");
        setState((prev) => ({
          ...prev,
          code: "",
          isValid: false,
          error: null,
          promoCode: null,
          discountAmount: 0,
          discountBreakdown: null,
        }));
        return;
      }

      console.log("⏳ [HOOK] Setting loading state");
      setState((prev) => ({
        ...prev,
        code: code.trim(),
        isLoading: true,
        error: null,
      }));

      try {
        console.log("🔄 [HOOK] Calling promoCodeService.validatePromoCode");
        const result: PromoCodeValidationResult =
          await promoCodeService.validatePromoCode(code.trim(), subtotal);

        console.log("📋 [HOOK] Validation result:", result);

        if (result.valid && result.promoCode) {
          console.log("✅ [HOOK] Valid promo code, calculating breakdown");
          const discountBreakdown = promoCodeService.calculateDiscountBreakdown(
            result.promoCode,
            subtotal,
            0 // We'll calculate delivery fee separately
          );

          setState((prev) => ({
            ...prev,
            isValid: true,
            isLoading: false,
            error: null,
            promoCode: result.promoCode!,
            discountAmount: result.discountAmount || 0,
            discountBreakdown,
          }));
          console.log("✅ [HOOK] State updated with valid promo code");
        } else {
          console.log("❌ [HOOK] Invalid promo code, updating error state");
          setState((prev) => ({
            ...prev,
            isValid: false,
            isLoading: false,
            error: result.error || "Invalid promo code",
            promoCode: null,
            discountAmount: 0,
            discountBreakdown: null,
          }));
        }
      } catch (error) {
        console.error("❌ [HOOK] Error validating promo code:", error);
        setState((prev) => ({
          ...prev,
          isValid: false,
          isLoading: false,
          error: "Failed to validate promo code. Please try again.",
          promoCode: null,
          discountAmount: 0,
          discountBreakdown: null,
        }));
      }
    },
    []
  );

  const updateDiscountBreakdown = useCallback(
    (subtotal: number, deliveryFee: number) => {
      console.log("🔄 [HOOK] updateDiscountBreakdown called with:", {
        subtotal,
        deliveryFee,
        promoCode: state.promoCode,
      });

      if (state.promoCode) {
        const discountBreakdown = promoCodeService.calculateDiscountBreakdown(
          state.promoCode,
          subtotal,
          deliveryFee
        );

        console.log("💰 [HOOK] Calculated breakdown:", discountBreakdown);
        console.log("💰 [HOOK] Breakdown details:", {
          discountAmount: discountBreakdown.discountAmount,
          deliveryDiscount: discountBreakdown.deliveryDiscount,
          subtotalDiscount: discountBreakdown.subtotalDiscount,
          isFreeDelivery: discountBreakdown.isFreeDelivery,
        });

        setState((prev) => ({
          ...prev,
          discountAmount: discountBreakdown.discountAmount,
          discountBreakdown,
        }));

        console.log("✅ [HOOK] Discount breakdown updated");
      } else {
        console.log(
          "❌ [HOOK] No promo code available for breakdown calculation"
        );
      }
    },
    [state.promoCode]
  );

  const applyPromoCode = useCallback(async (): Promise<boolean> => {
    if (!state.promoCode) {
      return false;
    }

    try {
      const success = await promoCodeService.applyPromoCode(
        state.promoCode.code
      );
      return success;
    } catch (error) {
      console.error("Error applying promo code:", error);
      return false;
    }
  }, [state.promoCode]);

  const removePromoCode = useCallback(() => {
    setState({
      code: "",
      isValid: false,
      isLoading: false,
      error: null,
      promoCode: null,
      discountAmount: 0,
      discountBreakdown: null,
    });
  }, []);

  const setPromoCode = useCallback((code: string) => {
    setState((prev) => ({
      ...prev,
      code: code.trim(),
      error: null,
    }));
  }, []);

  return {
    ...state,
    validatePromoCode,
    updateDiscountBreakdown,
    applyPromoCode,
    removePromoCode,
    setPromoCode,
  };
};
