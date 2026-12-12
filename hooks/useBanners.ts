import { useEffect } from "react";
import { fetchBanners } from "../src/actions/bannerActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export const useBanners = () => {
  const dispatch = useAppDispatch();
  const { banners, loading, error, lastFetched } = useAppSelector(
    (state) => state.banners
  );

  // Fetch in background if data is stale or missing
  useEffect(() => {
    const now = Date.now();
    const needsRefresh =
      banners.length === 0 ||
      !lastFetched ||
      now - lastFetched > CACHE_DURATION;

    if (needsRefresh && !loading) {
      dispatch(fetchBanners());
    }
  }, [dispatch, banners.length, lastFetched, loading]);

  const refetchBanners = () => {
    dispatch(fetchBanners());
  };

  // Show loading if we're fetching and don't have cached data
  const isLoading = banners.length === 0 && loading;

  return {
    banners, // Return cached data immediately
    loading: isLoading,
    error,
    initialLoadSettled: Boolean(lastFetched) || Boolean(error),
    refetchBanners,
  };
};
