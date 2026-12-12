import { fetchActiveHomeAdBanners } from "@/src/actions/homeAdBannersActions";
import { HomeAdBanner } from "@/src/types/homeAdBanners";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useHomeAdBanners() {
  const [banners, setBanners] = useState<HomeAdBanner[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchActiveHomeAdBanners();
      setBanners(data);
    } catch (error) {
      console.error("Error loading home ad banners:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const topStrip = useMemo(
    () => banners.filter((banner) => banner.placement === "top_strip"),
    [banners],
  );

  const stackedPromo = useMemo(
    () => banners.filter((banner) => banner.placement === "stacked_promo"),
    [banners],
  );

  return { banners, topStrip, stackedPromo, loading, refetch };
}
