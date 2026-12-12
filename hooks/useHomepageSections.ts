import { useCallback, useEffect, useRef, useState } from "react";
import { SUPABASE_EDGE_FUNCTIONS } from "../constants/ApiUtills";
import {
  fetchHomepageFromEdgePaginatedThunk,
  fetchHomepageSectionProducts,
} from "../src/actions/homepageSectionsActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { HomepageSection } from "../src/types/homepageSections";

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const LOADING_TIMEOUT = 5 * 1000; // 5 seconds
type AdaptiveFetchConfig = {
  profileName: "slow" | "normal" | "fast";
  sectionPageSize: number;
  maxProductsPerSection: number;
};

const ADAPTIVE_FETCH_DEFAULTS: AdaptiveFetchConfig = {
  profileName: "normal",
  sectionPageSize: 5,
  maxProductsPerSection: 4,
};

function getAdaptiveFetchConfigFromRtt(
  rttMs: number | null,
): AdaptiveFetchConfig {
  if (rttMs == null) {
    return {
      profileName: "slow",
      sectionPageSize: 4,
      maxProductsPerSection: 3,
    };
  }

  if (rttMs <= 600) {
    return {
      profileName: "fast",
      sectionPageSize: 6,
      maxProductsPerSection: 5,
    };
  }

  if (rttMs <= 1600) {
    return ADAPTIVE_FETCH_DEFAULTS;
  }

  return {
    profileName: "slow",
    sectionPageSize: 4,
    maxProductsPerSection: 3,
  };
}

export const useHomepageSections = () => {
  const dispatch = useAppDispatch();
  const {
    sections,
    loading,
    error,
    lastFetched,
    loadingSections,
    hasMoreSections,
    currentPage,
    isLoadingMoreSections,
  } = useAppSelector(
    (state) =>
      state.homepageSections ?? {
        sections: [],
        loading: false,
        error: null,
        lastFetched: null,
        loadingSections: {},
        hasMoreSections: false,
        currentPage: 0,
        isLoadingMoreSections: false,
      },
  );

  // Track loading timeout to prevent infinite loading
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [adaptiveFetchConfig, setAdaptiveFetchConfig] = useState<AdaptiveFetchConfig>(
    ADAPTIVE_FETCH_DEFAULTS,
  );
  const [networkProbeSettled, setNetworkProbeSettled] = useState(false);

  // Check if we have cached data
  const hasCachedData = sections.length > 0;

  // Page 1 may return many mid-page sections plus the first feed page, so
  // section count can exceed pageSize even when pagination is working.
  // Only refresh when cache is missing or stale.
  const needsRefresh =
    !hasCachedData ||
    !lastFetched ||
    Date.now() - lastFetched > CACHE_DURATION;

  // Detect network quality once per mount using a tiny edge endpoint ping.
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const startedAt = Date.now();

    fetch(SUPABASE_EDGE_FUNCTIONS.HOMEPAGE_PAGINATED, {
      method: "HEAD",
      signal: controller.signal,
    })
      .then(() => {
        const rttMs = Date.now() - startedAt;
        if (!isMounted) return;
        const nextConfig = getAdaptiveFetchConfigFromRtt(rttMs);
        setAdaptiveFetchConfig(nextConfig);
        if (__DEV__) {
          console.log("[useHomepageSections] Adaptive fetch profile selected", {
            profile: nextConfig.profileName,
            sectionPageSize: nextConfig.sectionPageSize,
            maxProductsPerSection: nextConfig.maxProductsPerSection,
            probeRttMs: rttMs,
          });
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setAdaptiveFetchConfig(getAdaptiveFetchConfigFromRtt(null));
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (isMounted) setNetworkProbeSettled(true);
      });

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  // Set up loading timeout to prevent infinite loading
  useEffect(() => {
    if (loading && !hasCachedData) {
      setLoadingTimedOut(false);
      loadingTimeoutRef.current = setTimeout(() => {
        setLoadingTimedOut(true);
      }, LOADING_TIMEOUT);
    } else {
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

  // A failed first request used to be remembered for the whole process, so a
  // fresh install stayed blank until the app was killed and opened again.
  const fetchAttemptsRef = useRef(0);
  useEffect(() => {
    if (sections.length > 0) {
      fetchAttemptsRef.current = 0;
    }
  }, [sections.length]);

  useEffect(() => {
    // Wait for the network probe so the first request is the only page-1
    // request. A second page size must not replace sections already on screen.
    if (!networkProbeSettled) return;
    if (!needsRefresh || loading || isLoadingMoreSections) return;
    if (sections.length > 0) return;
    if (fetchAttemptsRef.current >= 3) return;

    const delay = fetchAttemptsRef.current === 0 ? 0 : fetchAttemptsRef.current * 1500;
    const timer = setTimeout(() => {
      fetchAttemptsRef.current += 1;
      dispatch(
        fetchHomepageFromEdgePaginatedThunk({
          page: 1,
          pageSize: adaptiveFetchConfig.sectionPageSize,
          maxProductsPerSection: adaptiveFetchConfig.maxProductsPerSection,
        }),
      );
    }, delay);

    return () => clearTimeout(timer);
  }, [
    dispatch,
    needsRefresh,
    loading,
    isLoadingMoreSections,
    adaptiveFetchConfig,
    sections.length,
    error,
    networkProbeSettled,
  ]);

  const loadMoreSections = useCallback(() => {
    if (!hasMoreSections || isLoadingMoreSections) return;
    const nextPage = currentPage < 1 ? 2 : currentPage + 1;
    dispatch(
      fetchHomepageFromEdgePaginatedThunk({
        page: nextPage,
        pageSize: adaptiveFetchConfig.sectionPageSize,
        maxProductsPerSection: adaptiveFetchConfig.maxProductsPerSection,
        append: true,
      }),
    );
  }, [
    dispatch,
    hasMoreSections,
    isLoadingMoreSections,
    currentPage,
    adaptiveFetchConfig,
  ]);

  const refetchFirstPage = useCallback(() => {
    return dispatch(
      fetchHomepageFromEdgePaginatedThunk({
        page: 1,
        pageSize: adaptiveFetchConfig.sectionPageSize,
        maxProductsPerSection: adaptiveFetchConfig.maxProductsPerSection,
      }),
    );
  }, [dispatch, adaptiveFetchConfig]);

  // Function to fetch products for a specific section
  const fetchSectionProducts = useCallback(
    (sectionId: string) => {
      const section = (sections || []).find((s) => s.id === sectionId);
      if (
        section &&
        !section.productsLoaded &&
        !(loadingSections || {})[sectionId]
      ) {
        dispatch(fetchHomepageSectionProducts(sectionId));
      }
    },
    [dispatch, sections, loadingSections],
  );

  // Legacy function for backward compatibility (fetches everything)
  const refetchHomepageSections = useCallback(() => {
    dispatch(
      fetchHomepageFromEdgePaginatedThunk({
        page: 1,
        pageSize: adaptiveFetchConfig.sectionPageSize,
        maxProductsPerSection: adaptiveFetchConfig.maxProductsPerSection,
      }),
    );
  }, [dispatch, adaptiveFetchConfig]);

  const refetchHomepageSectionsMetadata = useCallback(() => {
    dispatch(
      fetchHomepageFromEdgePaginatedThunk({
        page: 1,
        pageSize: adaptiveFetchConfig.sectionPageSize,
        maxProductsPerSection: adaptiveFetchConfig.maxProductsPerSection,
      }),
    );
  }, [dispatch, adaptiveFetchConfig]);

  // Check if a section is loading its products
  const isSectionLoading = useCallback(
    (sectionId: string) => {
      const value = (loadingSections || {})[sectionId] || false;
      return value;
    },
    [loadingSections],
  );

  return {
    sections: sections ?? [],
    loading: !hasCachedData && loading && !loadingTimedOut,
    initialLoadSettled: Boolean(lastFetched) || Boolean(error),
    /** True while any homepage page request is in flight (including refresh with cache). */
    isFetching: Boolean(loading || isLoadingMoreSections),
    error: error ?? null,
    hasMore: hasMoreSections,
    isLoadingMore: isLoadingMoreSections,
    loadMoreSections,
    refetchFirstPage,
    refetchHomepageSections,
    refetchHomepageSectionsMetadata,
    fetchSectionProducts,
    isSectionLoading,
  };
};

// Legacy export for backward compatibility
export type { HomepageSection };
