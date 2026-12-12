import { useAppSelector } from "@/src/store/hooks";
import {
  calculateDeliveryFee,
  DeliveryFeeResult,
  DeliveryLocation,
} from "@/src/utils/deliveryFeeCalculator";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUserProfile } from "./useUserProfile";

export interface UseDeliveryFeeResult {
  deliveryFee: number;
  isFreeShipping: boolean;
  distanceKm: number;
  zone: "local" | "nearby" | "distant" | "international";
  message?: string;
  requiresAdminApproval?: boolean;
  isLoading: boolean;
  error?: string;
  recalculateFee: (orderValue: number, location?: DeliveryLocation) => void;
}

export const useDeliveryFee = (
  orderValue: number,
  customLocation?: DeliveryLocation
): UseDeliveryFeeResult => {
  const { userProfile } = useUserProfile();
  const {
    centerPoint,
    loading: centerPointLoading,
    error: centerPointError,
  } = useAppSelector((state) => state.centerPoint);
  const [deliveryResult, setDeliveryResult] = useState<DeliveryFeeResult>({
    fee: 0,
    isFreeShipping: false,
    distanceKm: 0,
    zone: "local",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  
  // Debounce timer ref
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Memoize delivery location to prevent unnecessary recalculations
  const deliveryLocation = useMemo<DeliveryLocation | null>(() => {
    if (customLocation) {
      return customLocation;
    } else if (
      userProfile?.business_latitude &&
      userProfile?.business_longitude
    ) {
      return {
        latitude: userProfile.business_latitude,
        longitude: userProfile.business_longitude,
        address: userProfile.address,
      };
    }
    return null;
  }, [
    customLocation?.latitude,
    customLocation?.longitude,
    customLocation?.address,
    userProfile?.business_latitude,
    userProfile?.business_longitude,
    userProfile?.address,
  ]);

  const recalculateFee = useCallback(
    async (orderValue: number, location?: DeliveryLocation) => {
      setIsLoading(true);
      setError(undefined);

      try {
        // Use provided location, memoized location, or default
        let finalLocation: DeliveryLocation;

        if (location) {
          finalLocation = location;
        } else if (deliveryLocation) {
          finalLocation = deliveryLocation;
        } else {
          // Default to center coordinates if no location available
          finalLocation = {
            latitude: 25.2048,
            longitude: 55.2708,
            address: "Default location",
          };
        }

        const result = await calculateDeliveryFee(orderValue, finalLocation);
        setDeliveryResult(result);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to calculate delivery fee"
        );
        console.error("Delivery fee calculation error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [deliveryLocation]
  );

  // Recalculate when order value, delivery location, or user profile changes
  // Use debouncing to prevent rapid recalculations
  useEffect(() => {
    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (orderValue > 0) {
      // Debounce the calculation by 300ms to prevent rapid recalculations
      debounceTimerRef.current = setTimeout(async () => {
        setIsLoading(true);
        setError(undefined);

        try {
          // Use memoized delivery location or default
          let finalLocation: DeliveryLocation;

          if (deliveryLocation) {
            finalLocation = deliveryLocation;
          } else {
            // Default to center coordinates if no location available
            finalLocation = {
              latitude: 25.2048,
              longitude: 55.2708,
              address: "Default location",
            };
          }

          const result = await calculateDeliveryFee(
            orderValue,
            finalLocation
          );
          setDeliveryResult(result);
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to calculate delivery fee"
          );
          console.error("Delivery fee calculation error:", err);
        } finally {
          setIsLoading(false);
        }
      }, 300); // 300ms debounce delay
    }

    // Cleanup function to clear timer on unmount or dependency change
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [orderValue, deliveryLocation]);

  return {
    deliveryFee: deliveryResult.fee,
    isFreeShipping: deliveryResult.isFreeShipping,
    distanceKm: deliveryResult.distanceKm,
    zone: deliveryResult.zone,
    message: deliveryResult.message,
    requiresAdminApproval: deliveryResult.requiresAdminApproval,
    isLoading: isLoading || centerPointLoading,
    error: error || centerPointError || undefined,
    recalculateFee,
  };
};
