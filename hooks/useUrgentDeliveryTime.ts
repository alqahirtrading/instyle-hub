import supabase from "@/constants/supabase";
import { useEffect, useState } from "react";
import { isWithinIndiaDailyWindow } from "../src/utils/indiaActiveHours.mjs";

export interface UrgentDeliveryTime {
  id: string;
  delivery_time_label: string | null;
  created_at: string;
  updated_at: string;
}

export interface UseUrgentDeliveryTimeResult {
  urgentDeliveryTime: UrgentDeliveryTime | null;
  isLoading: boolean;
  error: string | null;
}

export const useUrgentDeliveryTime = (): UseUrgentDeliveryTimeResult => {
  const [urgentDeliveryTime, setUrgentDeliveryTime] =
    useState<UrgentDeliveryTime | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUrgentDeliveryTime = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const now = new Date().toISOString();

        const { data, error: fetchError } = await supabase
          .from("urgent_delivery")
          .select("*")
          .eq("is_active", true)
          .lte("start_time", now)
          .gte("end_time", now)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (fetchError) {
          throw fetchError;
        }

        // If no active urgent delivery found, that's okay
        if (
          !data ||
          !isWithinIndiaDailyWindow(
            (data as { active_start_time?: string | null }).active_start_time,
            (data as { active_end_time?: string | null }).active_end_time,
          )
        ) {
          setUrgentDeliveryTime(null);
          return;
        }

        setUrgentDeliveryTime(data as UrgentDeliveryTime);
      } catch (err) {
        console.error("Error fetching urgent delivery time:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to fetch urgent delivery time"
        );
        setUrgentDeliveryTime(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUrgentDeliveryTime();
  }, []);

  return {
    urgentDeliveryTime,
    isLoading,
    error,
  };
};
