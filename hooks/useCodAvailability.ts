import { codPincodeService } from "@/src/services/codPincodeService";
import { useCallback, useEffect, useRef, useState } from "react";

export interface CodAvailabilityState {
  isCodAllowed: boolean;
  isLoading: boolean;
  error: string | null;
}

// Cache for COD availability results to avoid repeated queries
const codCache = new Map<string, { isAllowed: boolean; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export const useCodAvailability = (pincode: string | undefined | null) => {
  const [state, setState] = useState<CodAvailabilityState>({
    isCodAllowed: true, // Default to true to avoid blocking users initially
    isLoading: false,
    error: null,
  });

  // Debounce timer ref
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const checkCodAvailability = useCallback(async (pincodeToCheck: string) => {
    if (!pincodeToCheck || pincodeToCheck.trim() === "") {
      console.log("⚠️ [COD_HOOK] Empty pincode, defaulting to COD not allowed");
      setState({
        isCodAllowed: false,
        isLoading: false,
        error: null,
      });
      return;
    }

    const normalizedPincode = pincodeToCheck.trim();

    // Check cache first
    const cached = codCache.get(normalizedPincode);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log("✅ [COD_HOOK] Using cached COD availability result");
      setState({
        isCodAllowed: cached.isAllowed,
        isLoading: false,
        error: null,
      });
      return;
    }

    console.log("🔄 [COD_HOOK] Checking COD availability for pincode:", normalizedPincode);
    setState((prev) => ({
      ...prev,
      isLoading: true,
      error: null,
    }));

    try {
      const isAllowed = await codPincodeService.checkCodAllowed(normalizedPincode);
      
      // Cache the result
      codCache.set(normalizedPincode, {
        isAllowed,
        timestamp: Date.now(),
      });
      
      console.log("✅ [COD_HOOK] COD availability result:", isAllowed);
      setState({
        isCodAllowed: isAllowed,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      console.error("❌ [COD_HOOK] Error checking COD availability:", error);
      setState({
        isCodAllowed: false, // Default to false on error for safety
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to check COD availability",
      });
    }
  }, []);

  // Check COD availability when pincode changes with debouncing
  useEffect(() => {
    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (pincode) {
      // Debounce the check by 300ms to prevent rapid checks
      debounceTimerRef.current = setTimeout(() => {
        checkCodAvailability(pincode);
      }, 300);
    } else {
      // If no pincode, default to COD not allowed
      setState({
        isCodAllowed: false,
        isLoading: false,
        error: null,
      });
    }

    // Cleanup function
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [pincode, checkCodAvailability]);

  return {
    ...state,
    checkCodAvailability,
  };
};

