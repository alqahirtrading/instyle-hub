import supabase from "@/constants/supabase";
import { useEffect, useState } from "react";

export interface MinimumOrder {
  id: string;
  value: number;
  created_at: string;
  updated_at: string;
}

export interface UseMinimumOrderResult {
  minimumOrder: MinimumOrder | null;
  isLoading: boolean;
  error: string | null;
}

export const useMinimumOrder = (): UseMinimumOrderResult => {
  const [minimumOrder, setMinimumOrder] = useState<MinimumOrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMinimumOrder = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase
          .from("minimum_order")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (fetchError) {
          // If no rows found, that's okay - just means no minimum order is set
          if (fetchError.code === "PGRST116") {
            setMinimumOrder(null);
            return;
          }
          throw fetchError;
        }

        setMinimumOrder(data as MinimumOrder);
      } catch (err) {
        console.error("Error fetching minimum order:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch minimum order"
        );
        setMinimumOrder(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMinimumOrder();
  }, []);

  return {
    minimumOrder,
    isLoading,
    error,
  };
};
