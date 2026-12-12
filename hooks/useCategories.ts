import { useEffect } from "react";
import { fetchCategories } from "../src/actions/categoriesActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export const useCategories = () => {
  const dispatch = useAppDispatch();
  const { categories, loading, error, lastFetched } = useAppSelector(
    (state) => state.categories
  );

  // Fetch in background if data is stale or missing
  useEffect(() => {
    const now = Date.now();
    const needsRefresh =
      categories.length === 0 ||
      !lastFetched ||
      now - lastFetched > CACHE_DURATION;

    if (needsRefresh && !loading) {
      dispatch(fetchCategories());
    }
  }, [dispatch, categories.length, lastFetched, loading]);

  const refetchCategories = () => {
    dispatch(fetchCategories());
  };

  // Show loading if we're fetching and don't have cached data
  const isLoading = categories.length === 0 && loading;

  return {
    categories, // Return cached data immediately
    loading: isLoading,
    error,
    refetchCategories,
  };
};
