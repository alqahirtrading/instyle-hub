import supabase from "@/constants/supabase";
import { useEffect, useState } from "react";

export interface PlatformFee {
  id: string;
  fee_type: "percentage" | "fixed";
  fee_amount: number;
  description?: string;
  is_active: boolean;
  minimum_order_amount: number;
  created_at: string;
  updated_at: string;
}

export interface UsePlatformFeeResult {
  platformFee: PlatformFee | null;
  isLoading: boolean;
  error: string | null;
}

export const usePlatformFee = (): UsePlatformFeeResult => {
  const [platformFee, setPlatformFee] = useState<PlatformFee | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlatformFee = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase
          .from("platform_fee")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (fetchError) {
          // If no rows found, that's okay - just means no active platform fee
          if (fetchError.code === "PGRST116") {
            setPlatformFee(null);
            return;
          }
          throw fetchError;
        }

        setPlatformFee(data as PlatformFee);
      } catch (err) {
        console.error("Error fetching platform fee:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch platform fee"
        );
        setPlatformFee(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPlatformFee();
  }, []);

  return {
    platformFee,
    isLoading,
    error,
  };
};
