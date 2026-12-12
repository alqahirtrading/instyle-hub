import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchPromotionSectionsMetadata,
  fetchSpotlightSettings,
} from "../src/actions/promotionSectionsActions";
import supabase from "../constants/supabase";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { PromotionSection } from "../src/types/promotionSections";

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const LOADING_TIMEOUT = 10 * 1000; // 10 seconds timeout for loading

export const usePromotionSections = () => {
  const dispatch = useAppDispatch();
  const { sections, spotlightAutoScroll, loading, error, lastFetched } =
    useAppSelector((state) => state.promotionSections);

  // Track loading timeout to prevent infinite loading
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);
  const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check if we have cached data
  const hasCachedData = sections.length > 0;

  // Check if data needs refresh (stale or missing)
  const needsRefresh =
    !hasCachedData ||
    !lastFetched ||
    Date.now() - lastFetched > CACHE_DURATION;

  // Set up loading timeout to prevent infinite loading
  useEffect(() => {
    if (loading && !hasCachedData) {
      // Start timeout when loading begins
      setLoadingTimedOut(false);
      loadingTimeoutRef.current = setTimeout(() => {
        console.warn("Promotion sections loading timeout - stopping loading indicator");
        setLoadingTimedOut(true);
      }, LOADING_TIMEOUT);
    } else {
      // Clear timeout when loading completes
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      setLoadingTimedOut(false);
    }

    return () => {
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
      }
    };
  }, [loading, hasCachedData]);

  // Refresh auto-scroll when auth session becomes available
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        dispatch(fetchSpotlightSettings());
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [dispatch]);

  // Always refresh spotlight auto-scroll setting (admin can toggle anytime)
  useFocusEffect(
    useCallback(() => {
      dispatch(fetchSpotlightSettings());
    }, [dispatch])
  );

  // Fetch metadata only (lightweight) - products load on-demand when user taps a section
  useEffect(() => {
    if (needsRefresh && !loading) {
      dispatch(fetchPromotionSectionsMetadata());
    }
  }, [dispatch, needsRefresh, loading]);

  const refetchPromotionSections = () => {
    dispatch(fetchPromotionSectionsMetadata());
    dispatch(fetchSpotlightSettings());
  };

  return {
    sections, // Return cached data immediately
    spotlightAutoScroll,
    // Never show loading if we have cached data, or if loading has timed out
    loading: !hasCachedData && loading && !loadingTimedOut,
    error,
    initialLoadSettled: Boolean(lastFetched) || Boolean(error),
    refetchPromotionSections,
  };
};

// Legacy export for backward compatibility
export type { PromotionSection };
