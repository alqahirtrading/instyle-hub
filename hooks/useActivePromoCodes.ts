import {
  PromoCode,
  promoCodeService,
} from "@/src/services/promoCodeService";
import { useCallback, useEffect, useRef, useState } from "react";

export function useActivePromoCodes() {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [promoOffersAutoScroll, setPromoOffersAutoScroll] = useState(false);
  const [loading, setLoading] = useState(true);
  const hasPromosRef = useRef(false);

  const refetch = useCallback(async () => {
    // Only show skeletons when we have nothing to display yet.
    if (!hasPromosRef.current) {
      setLoading(true);
    }

    try {
      // Fetch promos independently so auto-scroll settings never block cards.
      const data = await promoCodeService.fetchActivePromoCodes();
      setPromos(data);
      hasPromosRef.current = data.length > 0;
      setLoading(false);

      promoCodeService
        .fetchPromoOffersAutoScroll()
        .then(setPromoOffersAutoScroll)
        .catch(() => setPromoOffersAutoScroll(false));
    } catch (error) {
      console.error("Error loading promo offers:", error);
      setPromos([]);
      hasPromosRef.current = false;
      setPromoOffersAutoScroll(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { promos, promoOffersAutoScroll, loading, refetch };
}
