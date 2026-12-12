import supabase from "@/constants/supabase";
import { useEffect, useState } from "react";

export interface NormalDeliveryTime {
  id: string;
  value: string;
  created_at: string;
  updated_at: string;
}

export interface UseNormalDeliveryTimeResult {
  normalDeliveryTime: NormalDeliveryTime | null;
  isLoading: boolean;
  error: string | null;
}

export const useNormalDeliveryTime = (): UseNormalDeliveryTimeResult => {
  const [normalDeliveryTime, setNormalDeliveryTime] =
    useState<NormalDeliveryTime | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchNormalDeliveryTime = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase
          .from("normal_delivery_time")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (fetchError) {
          // If no rows found, that's okay - just means no normal delivery time is set
          if (fetchError.code === "PGRST116") {
            setNormalDeliveryTime(null);
            return;
          }
          throw fetchError;
        }

        setNormalDeliveryTime(data as NormalDeliveryTime);
      } catch (err) {
        console.error("Error fetching normal delivery time:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to fetch normal delivery time"
        );
        setNormalDeliveryTime(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchNormalDeliveryTime();
  }, []);

  return {
    normalDeliveryTime,
    isLoading,
    error,
  };
};
