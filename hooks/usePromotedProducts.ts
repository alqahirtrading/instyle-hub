import { useEffect } from "react";
import { fetchPromotedProducts } from "../src/actions/promotedProductsActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export const usePromotedProducts = () => {
  const dispatch = useAppDispatch();
  const { promotedProducts, loading, error, lastFetched } = useAppSelector(
    (state) => state.promotedProducts
  );

  // Check if we have cached data
  const hasCachedData = promotedProducts.length > 0;

  // Check if data needs refresh (stale or missing)
  const needsRefresh =
    !hasCachedData ||
    !lastFetched ||
    Date.now() - lastFetched > CACHE_DURATION;

  // Fetch in background if data is stale or missing
  // Show cached data immediately while fetching
  useEffect(() => {
    if (needsRefresh && !loading) {
      // Fetch in background - don't block UI
      dispatch(fetchPromotedProducts());
    }
  }, [dispatch, needsRefresh, loading]);

  const refetchPromotedProducts = () => {
    dispatch(fetchPromotedProducts());
  };

  return {
    promotedProducts, // Return cached data immediately
    loading: !hasCachedData && loading, // Never show loading if we have cached data
    error,
    refetchPromotedProducts,
  };
};
