import { useCallback, useEffect, useState } from "react";
import supabase from "../constants/supabase";
import { CartItem } from "../src/slices/cartSlice";
import {
  normalizePincodeForComparison,
  pincodeMatchesList,
} from "../src/utils/deliveryPincode";
import { isWithinIndiaDailyWindow } from "../src/utils/indiaActiveHours.mjs";
import { resolveUrgentDeliveryProductIds } from "../src/utils/urgentDeliveryProducts";

export interface UrgentDelivery {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  is_home_screen?: boolean;
  image?: string;
  banner?: string;
  price: number;
  delivery_time_label?: string;
  delivery_time_minutes?: number | null;
  benefits?: string[];
  pincodes: string[];
  /** Daily start clock in India time, e.g. "12:00:00". */
  active_start_time?: string | null;
  /** Daily end clock in India time, inclusive, e.g. "18:00:00". */
  active_end_time?: string | null;
  created_at: string;
  updated_at: string;
}

const ACTIVE_PLANS_CACHE_MS = 5 * 60 * 1000;
let activePlansCache: {
  plans: UrgentDelivery[];
  timestamp: number;
} | null = null;

export async function fetchActiveUrgentDeliveryPlans(
  options: { force?: boolean } = {},
): Promise<UrgentDelivery[]> {
  if (
    !options.force &&
    activePlansCache &&
    Date.now() - activePlansCache.timestamp < ACTIVE_PLANS_CACHE_MS
  ) {
    return activePlansCache.plans;
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("urgent_delivery")
    .select("*")
    .eq("is_active", true)
    .lte("start_time", now)
    .gte("end_time", now)
    .order("is_home_screen", { ascending: false })
    .order("delivery_time_minutes", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  const plans = (data || [])
    .map(mapUrgentDeliveryRow)
    .filter((plan) =>
      isWithinIndiaDailyWindow(plan.active_start_time, plan.active_end_time),
    );
  activePlansCache = { plans, timestamp: Date.now() };
  return plans;
}

/** Sync read of last fetched plans (for instant UI on remount). */
export function getCachedActiveUrgentDeliveryPlans(): UrgentDelivery[] {
  if (
    !activePlansCache ||
    Date.now() - activePlansCache.timestamp >= ACTIVE_PLANS_CACHE_MS
  ) {
    return [];
  }
  return activePlansCache.plans.filter((plan) =>
    isWithinIndiaDailyWindow(plan.active_start_time, plan.active_end_time),
  );
}

function mapUrgentDeliveryRow(row: Record<string, unknown>): UrgentDelivery {
  return {
    id: row.id as string,
    title: row.title as string,
    start_time: row.start_time as string,
    end_time: row.end_time as string,
    is_active: row.is_active as boolean,
    is_home_screen: Boolean(row.is_home_screen),
    image: row.image as string | undefined,
    banner: typeof row.banner === "string" && row.banner.trim()
      ? row.banner.trim()
      : undefined,
    price: Number(row.price) || 0,
    delivery_time_label: row.delivery_time_label as string | undefined,
    delivery_time_minutes: row.delivery_time_minutes as number | null | undefined,
    benefits: Array.isArray(row.benefits) ? (row.benefits as string[]) : [],
    pincodes: (row.pincodes as string[]) || [],
    active_start_time: (row.active_start_time as string | null) ?? null,
    active_end_time: (row.active_end_time as string | null) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export interface UrgentDeliveryEligibility {
  isEligible: boolean;
  isInServiceArea: boolean;
  urgentDelivery: UrgentDelivery | null;
  price: number;
  loading: boolean;
  error: string | null;
}

const CACHE_DURATION = 2 * 60 * 1000; // 2 minutes cache
let eligibilityCache: {
  cartProductIds: string[];
  pincode: string | null;
  result: UrgentDeliveryEligibility;
  timestamp: number;
} | null = null;

const emptyEligibility = (): UrgentDeliveryEligibility => ({
  isEligible: false,
  isInServiceArea: false,
  urgentDelivery: null,
  price: 0,
  loading: false,
  error: null,
});

export const useUrgentDelivery = (
  cartItems: CartItem[],
  pincode: string | null | undefined,
  lockedUrgentDeliveryId?: string | null,
) => {
  const [eligibility, setEligibility] = useState<UrgentDeliveryEligibility>(
    emptyEligibility()
  );

  const checkEligibility = useCallback(async () => {
    if (!cartItems || cartItems.length === 0) {
      setEligibility(emptyEligibility());
      return;
    }

    const cartProductIds = Array.from(
      new Set(cartItems.map((item) => item.productId))
    );

    const normalizedPincode = pincode
      ? normalizePincodeForComparison(pincode) || null
      : null;

    if (
      eligibilityCache &&
      eligibilityCache.cartProductIds.length === cartProductIds.length &&
      eligibilityCache.cartProductIds.every((id) =>
        cartProductIds.includes(id)
      ) &&
      eligibilityCache.pincode === normalizedPincode &&
      Date.now() - eligibilityCache.timestamp < CACHE_DURATION
    ) {
      // Prefer locked plan over cached result when lock is set
      if (
        !lockedUrgentDeliveryId ||
        eligibilityCache.result.urgentDelivery?.id === lockedUrgentDeliveryId
      ) {
        setEligibility(eligibilityCache.result);
        return;
      }
    }

    setEligibility((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const now = new Date().toISOString();

      // When cart is locked to a plan, evaluate that plan first / only
      let urgentDeliveries: Record<string, unknown>[] | null = null;

      if (lockedUrgentDeliveryId) {
        const { data: lockedPlan, error: lockedError } = await supabase
          .from("urgent_delivery")
          .select("*")
          .eq("id", lockedUrgentDeliveryId)
          .maybeSingle();

        if (lockedError) throw lockedError;
        urgentDeliveries =
          lockedPlan &&
          isWithinIndiaDailyWindow(
            lockedPlan.active_start_time as string | null,
            lockedPlan.active_end_time as string | null,
          )
            ? [lockedPlan]
            : [];
      } else {
        const { data, error: urgentError } = await supabase
          .from("urgent_delivery")
          .select("*")
          .eq("is_active", true)
          .eq("is_home_screen", false)
          .lte("start_time", now)
          .gte("end_time", now)
          .order("delivery_time_minutes", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false });

        if (urgentError) {
          throw urgentError;
        }
        urgentDeliveries = (data || []).filter((plan) =>
          isWithinIndiaDailyWindow(
            plan.active_start_time as string | null,
            plan.active_end_time as string | null,
          ),
        );
      }

      if (!urgentDeliveries || urgentDeliveries.length === 0) {
        const result = emptyEligibility();
        setEligibility(result);
        eligibilityCache = {
          cartProductIds,
          pincode: normalizedPincode,
          result,
          timestamp: Date.now(),
        };
        return;
      }

      let outOfAreaMatch: UrgentDeliveryEligibility | null = null;

      for (const urgentDelivery of urgentDeliveries) {
        const planProductIds = await resolveUrgentDeliveryProductIds(
          urgentDelivery.id as string,
          { pincode: normalizedPincode },
        );

        if (planProductIds.length === 0) {
          continue;
        }

        const allProductsEligible = cartProductIds.every((id) =>
          planProductIds.includes(id),
        );

        // Locked plan: still apply fee/time even if catalog drifted; require all items on plan otherwise skip
        if (!allProductsEligible && !lockedUrgentDeliveryId) {
          continue;
        }

        if (!allProductsEligible && lockedUrgentDeliveryId) {
          // Keep locked plan for fee/time when user only bought from that section
          // even if catalog resolution is incomplete for edge cases
        }

        const mapped = mapUrgentDeliveryRow(urgentDelivery);

        if (!normalizedPincode) {
          if (!outOfAreaMatch) {
            outOfAreaMatch = {
              isEligible: false,
              isInServiceArea: false,
              urgentDelivery: mapped,
              price: mapped.price,
              loading: false,
              error: null,
            };
          }
          continue;
        }

        const inServiceArea = pincodeMatchesList(
          normalizedPincode,
          mapped.pincodes
        );

        if (inServiceArea && (allProductsEligible || lockedUrgentDeliveryId)) {
          const result: UrgentDeliveryEligibility = {
            isEligible: true,
            isInServiceArea: true,
            urgentDelivery: mapped,
            price: mapped.price,
            loading: false,
            error: null,
          };
          setEligibility(result);
          eligibilityCache = {
            cartProductIds,
            pincode: normalizedPincode,
            result,
            timestamp: Date.now(),
          };
          return;
        }

        if (!outOfAreaMatch) {
          outOfAreaMatch = {
            isEligible: false,
            isInServiceArea: false,
            urgentDelivery: mapped,
            price: mapped.price,
            loading: false,
            error: null,
          };
        }
      }

      const result = outOfAreaMatch ?? emptyEligibility();
      setEligibility(result);
      eligibilityCache = {
        cartProductIds,
        pincode: normalizedPincode,
        result,
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error("Error checking urgent delivery eligibility:", error);
      const result: UrgentDeliveryEligibility = {
        ...emptyEligibility(),
        error:
          error instanceof Error
            ? error.message
            : "Failed to check eligibility",
      };
      setEligibility(result);
    }
  }, [cartItems, pincode, lockedUrgentDeliveryId]);

  useEffect(() => {
    checkEligibility();
  }, [checkEligibility]);

  return eligibility;
};
