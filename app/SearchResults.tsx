import { imagePath } from "@/assets/images/imagepath";
import HomeQuickDealBadges from "@/components/HomeQuickDealBadges";
import UrgentAreaNotice from "@/components/UrgentAreaNotice";
import SearchBar from "@/components/SearchBar";
import SearchModal from "@/components/SearchModal";
import { ProductCardSkeleton } from "@/components/skeletons";
import BackButton from "@/components/ui/BackButton";
import { goBackWithinApp } from "@/src/utils/goBackWithinApp";
import { router, useLocalSearchParams, useSegments } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  InteractionManager,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import FilterBottomSheet from "../components/FilterBottomSheet";
import ProductCard from "../components/ProductCard";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useProducts } from "../hooks/useProducts";
import { useSavedProducts } from "../hooks/useSavedProducts";
import {
  extractPincodeFromText,
  googlePlacesService,
} from "../src/services/googlePlaces";
import {
  displayLocationText,
  setUserLocation,
} from "../src/slices/userLocationSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import {
  normalizePincodeForComparison,
  pincodeMatchesList,
} from "../src/utils/deliveryPincode";
import { getCachedActiveUrgentDeliveryPlans } from "../hooks/useUrgentDelivery";
import { findCategoryIdForHomepageSection } from "../src/utils/sectionCategory";
import { clearSectionProductIdCache } from "../src/utils/sectionProductIds";

const ITEMS_PER_PAGE = 15;
/** Matches home screen cream surface (HEADER_CREAM / BANNER_SURFACE). */
const HOME_CREAM = "#F2EEE1";

type SearchResultFilters = {
  searchQuery?: string;
  categoryIds?: string[];
  subcategoryIds?: string[];
  merchantId?: string;
  priceRange?: [number, number];
  colors?: string[];
  sizes?: string[];
  brands?: string[];
  conditions?: string[];
  minRating?: number;
  inStock?: boolean;
  homepageSectionId?: string;
  promotionSectionId?: string;
  routeCategoryId?: string;
  routeSubcategoryId?: string;
  routeMerchantId?: string;
};

export function SearchResultsListing() {
  const segments = useSegments();
  const aboveTabBar = segments[0] === "(tabs)";
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const userLocation = useAppSelector((state) => state.userLocation);
  const locationAddress = useAppSelector((state) =>
    displayLocationText(state.userLocation),
  );
  const [filterVisible, setFilterVisible] = useState(false);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const {
    searchQuery,
    categoryId,
    subcategoryId,
    merchantId,
    promotionSectionId,
    homepageSectionId,
    urgentDelivery,
  } = useLocalSearchParams<{
    searchQuery?: string;
    categoryId?: string;
    subcategoryId?: string;
    merchantId?: string;
    promotionSectionId?: string;
    homepageSectionId?: string;
    urgentDelivery?: string;
  }>();
  const lastSearchedQuery = useRef<string | null>(null);
  const lastCategoryId = useRef<string | null>(null);
  const lastSubcategoryId = useRef<string | null>(null);
  const lastMerchantId = useRef<string | null>(null);
  const lastPromotionSectionId = useRef<string | null>(null);
  const lastHomepageSectionId = useRef<string | null>(null);
  const pincodeResolveAttemptKey = useRef<string | null>(null);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [subcategoryName, setSubcategoryName] = useState<string | null>(null);
  const [merchantName, setMerchantName] = useState<string | null>(null);
  const [promotionSectionTitle, setPromotionSectionTitle] = useState<
    string | null
  >(null);
  const [homepageSectionTitle, setHomepageSectionTitle] = useState<
    string | null
  >(null);
  const activeHomepageSectionId = Array.isArray(homepageSectionId)
    ? homepageSectionId[0]
    : homepageSectionId;
  const urgentDeliveryHint =
    (Array.isArray(urgentDelivery) ? urgentDelivery[0] : urgentDelivery) ===
    "1";
  const cachedUrgentPlan =
    activeHomepageSectionId && urgentDeliveryHint
      ? getCachedActiveUrgentDeliveryPlans().find(
          (plan) => plan.id === activeHomepageSectionId,
        ) ?? null
      : null;
  const [isUrgentDeliverySection, setIsUrgentDeliverySection] = useState(
    Boolean(activeHomepageSectionId && urgentDeliveryHint),
  );
  /** When homepageSectionId is set, wait for lookup before showing filter. */
  const [urgentStatusResolved, setUrgentStatusResolved] = useState(
    !activeHomepageSectionId,
  );
  // Show urgent chrome immediately when navigating from home quick deals /
  // while we still resolve whether a homepage section is an urgent plan.
  // Only show urgent chrome when confirmed urgent (or explicit route hint).
  // Do NOT treat unresolved homepage sections as urgent — View All from normal
  // rails (Stationery, etc.) must use the search-style skeleton UI.
  const showUrgentChrome = isUrgentDeliverySection || urgentDeliveryHint;
  // Hide filter for urgent pages; show it for normal listings even while resolving.
  const showFilterButton = !showUrgentChrome;
  const [urgentDeliveryPincodes, setUrgentDeliveryPincodes] = useState<
    string[] | null
  >(cachedUrgentPlan ? cachedUrgentPlan.pincodes : null);
  const [urgentDeliveryBanner, setUrgentDeliveryBanner] = useState<
    string | null
  >(cachedUrgentPlan?.banner ?? null);
  const [isResolvingHeaderPincode, setIsResolvingHeaderPincode] =
    useState(false);
  const [isFarFromUrgentLocation, setIsFarFromUrgentLocation] = useState(false);
  const [sectionCategoryId, setSectionCategoryId] = useState<string | null>(
    null,
  );
  const [userFiltersApplied, setUserFiltersApplied] = useState(false);
  const [listSettled, setListSettled] = useState(false);
  const [urgentSearchText, setUrgentSearchText] = useState("");
  const urgentSearchApplied = useRef("");
  const fetchStartedRef = useRef(false);

  const {
    searchResults = [],
    filteredResults = [],
    activeFilters = null,
    loading = false,
    error = null,
    searchProductsByQuery,
    filterProductsByCriteria,
    clearFilters,
    // Paginated search functions
    searchProductsPaginatedByQuery,
    loadMoreSearchResults,
    resetSearchPaginationState,
    searchHasMore,
    searchIsLoadingMore,
    searchTotalCount,
    // Paginated filter functions
    filterProductsPaginatedByCriteria,
    loadMoreFilteredResults,
    resetFilterPaginationState,
    filterHasMore,
    filterIsLoadingMore,
    filterTotalCount,
  } = useProducts({ autoFetch: false });

  // Use the saved products hook to get authentication and wishlist functionality
  const { isAuthenticated, toggleSaveProduct, isProductSaved } =
    useSavedProducts();

  // Search for products when the component mounts or searchQuery changes
  // Skip search if we're viewing a promotion section or homepage section
  useEffect(() => {
    // Don't search if we're viewing a promotion section or homepage section
    if (promotionSectionId || homepageSectionId || subcategoryId || categoryId || merchantId) {
      return;
    }

    // Reset ref when searchQuery becomes null/undefined
    if (!searchQuery) {
      lastSearchedQuery.current = null;
      return;
    }

    // Only search if we have a new query and haven't searched for it already
    if (
      searchQuery &&
      searchProductsPaginatedByQuery &&
      searchQuery !== lastSearchedQuery.current
    ) {
      console.log("SearchResults: Searching for:", searchQuery);
      lastSearchedQuery.current = searchQuery;

      // Clear previous search results, filters, and pagination state
      clearFilters();
      resetSearchPaginationState();
      resetFilterPaginationState();

      // Perform new search
      searchProductsPaginatedByQuery(1, ITEMS_PER_PAGE, searchQuery);
    }
  }, [
    searchQuery,
    searchProductsPaginatedByQuery,
    resetSearchPaginationState,
    resetFilterPaginationState,
    clearFilters,
    promotionSectionId,
    homepageSectionId,
    subcategoryId,
    categoryId,
    merchantId,
  ]);

  // Clear filter state when leaving SearchResults so old category filters do not persist.
  useEffect(() => {
    return () => {
      clearFilters();
      resetFilterPaginationState();
    };
  }, [clearFilters, resetFilterPaginationState]);

  useEffect(() => {
    fetchStartedRef.current = false;
    setListSettled(false);
  }, [
    homepageSectionId,
    promotionSectionId,
    categoryId,
    subcategoryId,
    merchantId,
    searchQuery,
  ]);

  useEffect(() => {
    if (loading) {
      fetchStartedRef.current = true;
      return;
    }
    if (fetchStartedRef.current) {
      setListSettled(true);
    }
  }, [loading]);

  // Fetch display metadata in parallel to minimize request latency
  useEffect(() => {
    let cancelled = false;

    const fetchMetadata = async () => {
      try {
        if (homepageSectionId) {
          // Hide filter until we know whether this route is urgent delivery
          setUrgentStatusResolved(false);
          if (urgentDeliveryHint) {
            setIsUrgentDeliverySection(true);
          }
        } else {
          setUrgentStatusResolved(true);
        }

        const requests: any[] = [];

        if (categoryId) {
          requests.push(
            supabase
              .from("categories")
              .select("name")
              .eq("id", categoryId)
              .neq("status", "deleted")
              .single(),
          );
        } else {
          setCategoryName(null);
        }

        if (merchantId) {
          requests.push(
            supabase
              .from("users")
              .select("store_name, name")
              .eq("id", merchantId)
              .eq("user_type", "merchant")
              .single(),
          );
        } else {
          setMerchantName(null);
        }

        if (subcategoryId) {
          requests.push(
            supabase
              .from("subcategories")
              .select("name")
              .eq("id", subcategoryId)
              .neq("status", "deleted")
              .single(),
          );
        } else {
          setSubcategoryName(null);
        }

        if (promotionSectionId) {
          requests.push(
            supabase
              .from("promotion_sections")
              .select("title")
              .eq("id", promotionSectionId)
              .single(),
          );
        } else {
          setPromotionSectionTitle(null);
        }

        if (homepageSectionId) {
          requests.push(
            (async () => {
              const { data: urgentData } = await supabase
                .from("urgent_delivery")
                .select("title, pincodes, banner")
                .eq("id", homepageSectionId)
                .maybeSingle();
              if (urgentData) {
                return { data: urgentData, isUrgentDelivery: true };
              }
              const homepageResult = await supabase
                .from("homepage_sections")
                .select("title")
                .eq("id", homepageSectionId)
                .single();
              return { ...homepageResult, isUrgentDelivery: false };
            })(),
          );
        } else {
          setHomepageSectionTitle(null);
          setIsUrgentDeliverySection(false);
          setUrgentDeliveryPincodes(null);
          setUrgentDeliveryBanner(null);
          setUrgentStatusResolved(true);
        }

        const results = await Promise.all(requests);
        if (cancelled) return;

        let idx = 0;
        if (categoryId) {
          const res = results[idx++];
          setCategoryName(res?.error ? null : (res?.data?.name ?? null));
        }
        if (merchantId) {
          const res = results[idx++];
          setMerchantName(
            res?.error
              ? null
              : res?.data?.store_name || res?.data?.name || null,
          );
        }
        if (subcategoryId) {
          const res = results[idx++];
          setSubcategoryName(res?.error ? null : (res?.data?.name ?? null));
        }
        if (promotionSectionId) {
          const res = results[idx++];
          setPromotionSectionTitle(
            res?.error ? null : (res?.data?.title ?? null),
          );
        }
        if (homepageSectionId) {
          const res = results[idx++];
          setHomepageSectionTitle(
            res?.error ? null : (res?.data?.title ?? null),
          );
          if (res?.isUrgentDelivery && res?.data) {
            setIsUrgentDeliverySection(true);
            setUrgentDeliveryPincodes(
              Array.isArray(res.data.pincodes) ? res.data.pincodes : [],
            );
            const bannerUrl =
              typeof res.data.banner === "string" ? res.data.banner.trim() : "";
            setUrgentDeliveryBanner(bannerUrl || null);
          } else {
            setIsUrgentDeliverySection(false);
            setUrgentDeliveryPincodes(null);
            setUrgentDeliveryBanner(null);
          }
          setUrgentStatusResolved(true);
        }
      } catch (err) {
        console.error("Error fetching search metadata:", err);
        if (homepageSectionId) {
          setUrgentStatusResolved(true);
        }
      }
    };

    fetchMetadata();
    return () => {
      cancelled = true;
    };
  }, [
    categoryId,
    merchantId,
    subcategoryId,
    promotionSectionId,
    homepageSectionId,
    urgentDeliveryHint,
  ]);

  // Backfill header location pincode when viewing an urgent delivery section
  useEffect(() => {
    if (!isUrgentDeliverySection) {
      setIsResolvingHeaderPincode(false);
      return;
    }

    const stored = normalizePincodeForComparison(userLocation.pincode);
    if (stored) {
      setIsResolvingHeaderPincode(false);
      return;
    }

    if (!userLocation.latitude || !userLocation.longitude) {
      setIsResolvingHeaderPincode(false);
      return;
    }

    const attemptKey = `${userLocation.latitude},${userLocation.longitude}`;
    if (pincodeResolveAttemptKey.current === attemptKey) {
      return;
    }
    pincodeResolveAttemptKey.current = attemptKey;

    let cancelled = false;
    setIsResolvingHeaderPincode(true);
    const latitude = userLocation.latitude;
    const longitude = userLocation.longitude;
    const address = userLocation.address;
    const label = userLocation.label;

    googlePlacesService
      .reverseGeocode(latitude, longitude)
      .then((result) => {
        if (cancelled) return;
        const resolved =
          result?.pincode?.trim() ||
          extractPincodeFromText(result?.address) ||
          extractPincodeFromText(address) ||
          extractPincodeFromText(label) ||
          null;
        if (resolved) {
          dispatch(
            setUserLocation({
              latitude,
              longitude,
              address,
              label,
              pincode: resolved,
            }),
          );
        }
      })
      .catch((error) => {
        console.warn("Failed to resolve header location pincode:", error);
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolvingHeaderPincode(false);
        }
      });

    return () => {
      cancelled = true;
      if (pincodeResolveAttemptKey.current === attemptKey) {
        pincodeResolveAttemptKey.current = null;
      }
    };
  }, [
    dispatch,
    isUrgentDeliverySection,
    userLocation.latitude,
    userLocation.longitude,
    userLocation.pincode,
  ]);

  // Missing postal codes count as outside the plan. An address with no pin
  // used to hide this notice and leave an empty urgent screen.
  useEffect(() => {
    if (!isUrgentDeliverySection || urgentDeliveryPincodes === null) {
      return;
    }

    if (isResolvingHeaderPincode) {
      return;
    }

    const inServiceArea = pincodeMatchesList(
      userLocation.pincode,
      urgentDeliveryPincodes,
    );

    setIsFarFromUrgentLocation(!inServiceArea);
  }, [
    isResolvingHeaderPincode,
    isUrgentDeliverySection,
    urgentDeliveryPincodes,
    userLocation.pincode,
  ]);

  // Handle promotion section when component mounts or params change
  useEffect(() => {
    if (promotionSectionId) {
      const promotionSectionChanged =
        promotionSectionId !== lastPromotionSectionId.current;

      if (promotionSectionChanged && filterProductsPaginatedByCriteria) {
        console.log("SearchResults: Fetching products for promotion section:", {
          promotionSectionId,
        });
        lastPromotionSectionId.current = promotionSectionId;
        setUserFiltersApplied(false);
        clearFilters();
        resetFilterPaginationState();
        filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
          promotionSectionId,
        });
      }
    } else {
      // Reset ref when param is cleared
      lastPromotionSectionId.current = null;
    }
  }, [
    promotionSectionId,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
    clearFilters,
  ]);

  // Handle homepage section when component mounts or params change
  useEffect(() => {
    if (homepageSectionId) {
      const homepageSectionChanged =
        homepageSectionId !== lastHomepageSectionId.current;

      if (homepageSectionChanged) {
        console.log("SearchResults: Fetching products for homepage section:", {
          homepageSectionId,
        });
        lastHomepageSectionId.current = homepageSectionId;
        urgentSearchApplied.current = "";
        setUrgentSearchText("");
        setUserFiltersApplied(false);
        clearFilters();

        const routeCategoryId = Array.isArray(categoryId)
          ? categoryId[0]
          : categoryId;
        const titleHint = Array.isArray(searchQuery)
          ? searchQuery[0]
          : searchQuery;

        const loadHomepageSection = async () => {
          try {
            // Prefer categoryId from View All navigation — skips serial DB lookup.
            // Skip title→category for explicit urgent routes (plan id ≠ category).
            let matchedCategoryId = routeCategoryId?.trim() || null;
            if (!matchedCategoryId && !urgentDeliveryHint) {
              matchedCategoryId = await findCategoryIdForHomepageSection(
                homepageSectionId,
                titleHint,
              );
            }
            if (matchedCategoryId && filterProductsPaginatedByCriteria) {
              setSectionCategoryId(matchedCategoryId);
              lastCategoryId.current = matchedCategoryId;
              resetFilterPaginationState();
              filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
                categoryIds: [matchedCategoryId],
              });
              return;
            }

            setSectionCategoryId(null);
            if (filterProductsPaginatedByCriteria) {
              if (urgentDeliveryHint && urgentSearchApplied.current) return;
              resetFilterPaginationState();
              filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
                homepageSectionId,
              });
            } else {
              setListSettled(true);
            }
          } catch (error) {
            console.warn("SearchResults: Homepage section load failed:", error);
            setSectionCategoryId(null);
            if (filterProductsPaginatedByCriteria) {
              if (urgentDeliveryHint && urgentSearchApplied.current) return;
              resetFilterPaginationState();
              filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
                homepageSectionId,
              });
            } else {
              setListSettled(true);
            }
          }
        };

        // Let the urgent screen appear first, then load products on that screen.
        if (urgentDeliveryHint) {
          let started = false;
          let cancelled = false;
          const run = () => {
            if (cancelled || started) return;
            started = true;
            loadHomepageSection();
          };
          const handle = InteractionManager.runAfterInteractions(run);
          const fallback = setTimeout(run, 280);
          return () => {
            cancelled = true;
            handle.cancel();
            clearTimeout(fallback);
          };
        }
        loadHomepageSection();
      }
    } else {
      lastHomepageSectionId.current = null;
      setSectionCategoryId(null);
    }
  }, [
    homepageSectionId,
    categoryId,
    searchQuery,
    urgentDeliveryHint,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
    clearFilters,
  ]);

  // Re-resolve urgent catalog when the customer's PIN changes (all-PIN ∪ per-PIN).
  const lastUrgentPincodeRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isUrgentDeliverySection || !homepageSectionId) return;
    if (!filterProductsPaginatedByCriteria) return;

    const pin = normalizePincodeForComparison(userLocation.pincode) || null;
    if (lastUrgentPincodeRef.current === undefined) {
      // Initial mount — section-load effect already fetches.
      lastUrgentPincodeRef.current = pin;
      return;
    }
    if (lastUrgentPincodeRef.current === pin) return;
    lastUrgentPincodeRef.current = pin;

    clearSectionProductIdCache();
    resetFilterPaginationState();
    filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
      homepageSectionId,
      ...(urgentSearchApplied.current
        ? { searchQuery: urgentSearchApplied.current }
        : {}),
    });
  }, [
    isUrgentDeliverySection,
    homepageSectionId,
    userLocation.pincode,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
  ]);

  // Urgent delivery search stays on this screen and only matches this plan's items.
  useEffect(() => {
    if (!showUrgentChrome || !homepageSectionId || !filterProductsPaginatedByCriteria) {
      return;
    }
    const trimmed = urgentSearchText.trim();
    const timer = setTimeout(() => {
      if (trimmed === urgentSearchApplied.current) return;
      if (!trimmed && !urgentSearchApplied.current) return;
      urgentSearchApplied.current = trimmed;
      resetFilterPaginationState();
      filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
        homepageSectionId,
        ...(trimmed ? { searchQuery: trimmed } : {}),
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [
    urgentSearchText,
    showUrgentChrome,
    homepageSectionId,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
  ]);

  // Handle category and/or merchant filtering when component mounts or params change.
  // Skip when homepageSectionId owns the fetch (avoids a duplicate product query).
  useEffect(() => {
    if (homepageSectionId) {
      return;
    }

    if (categoryId || merchantId) {
      const categoryChanged = categoryId !== lastCategoryId.current;
      const merchantChanged = merchantId !== lastMerchantId.current;

      if (categoryChanged || merchantChanged) {
        console.log("SearchResults: Filtering by category/merchant:", {
          categoryId,
          merchantId,
        });

        const filters: {
          categoryIds?: string[];
          merchantId?: string;
        } = {};

        if (categoryId) {
          filters.categoryIds = [categoryId];
          lastCategoryId.current = categoryId;
        }

        if (merchantId) {
          filters.merchantId = merchantId;
          lastMerchantId.current = merchantId;
        }

        if (filterProductsPaginatedByCriteria) {
          // Reset pagination and fetch first page
          resetFilterPaginationState();
          filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, filters);
        }
      }
    } else {
      // Reset refs when params are cleared
      lastCategoryId.current = null;
      lastMerchantId.current = null;
    }
  }, [
    homepageSectionId,
    categoryId,
    merchantId,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
  ]);

  // Handle subcategory filtering when component mounts or params change
  useEffect(() => {
    if (subcategoryId) {
      const subcategoryChanged = subcategoryId !== lastSubcategoryId.current;

      if (subcategoryChanged) {
        console.log("SearchResults: Filtering by subcategory:", {
          subcategoryId,
        });

        const filters: {
          subcategoryIds?: string[];
        } = {};

        if (subcategoryId) {
          filters.subcategoryIds = [subcategoryId];
          lastSubcategoryId.current = subcategoryId;
        }

        if (filterProductsPaginatedByCriteria) {
          // Reset pagination and fetch first page
          resetFilterPaginationState();
          filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, filters);
        }
      }
    } else {
      // Reset ref when param is cleared
      lastSubcategoryId.current = null;
    }
  }, [
    subcategoryId,
    filterProductsPaginatedByCriteria,
    resetFilterPaginationState,
  ]);

  // Reset refs when params become null/undefined to ensure fresh state
  useEffect(() => {
    if (!searchQuery) {
      lastSearchedQuery.current = null;
    }
    if (!categoryId) {
      lastCategoryId.current = null;
    }
    if (!subcategoryId) {
      lastSubcategoryId.current = null;
    }
    if (!merchantId) {
      lastMerchantId.current = null;
    }
    if (!promotionSectionId) {
      lastPromotionSectionId.current = null;
    }
    if (!homepageSectionId) {
      lastHomepageSectionId.current = null;
    }
  }, [
    searchQuery,
    categoryId,
    subcategoryId,
    merchantId,
    promotionSectionId,
    homepageSectionId,
  ]);

  // Add a safety check for undefined values
  if (typeof searchResults === "undefined") {
    return (
      <SafeAreaView
        edges={showUrgentChrome ? (aboveTabBar ? [] : ["bottom"]) : undefined}
        style={[
          styles.container,
          {
            backgroundColor: showUrgentChrome
              ? HOME_CREAM
              : colors.background,
          },
        ]}
      >
        <View
          style={[
            styles.header,
            showUrgentChrome && {
              backgroundColor: HOME_CREAM,
              paddingTop: insets.top + heightToDp(2),
            },
          ]}
        >
          <BackButton onPress={() => goBackWithinApp()} />
          <Text
            style={[
              styles.title,
              { color: colors.darkText, marginLeft: widthToDp(5) },
            ]}
          >
            Loading...
          </Text>
          {showFilterButton ? (
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => setFilterVisible(true)}
              >
                <Image
                  source={imagePath.filterIcon || imagePath.searchIcon}
                  style={styles.actionIcon}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.headerActionsPlaceholder} />
          )}
        </View>
        {showUrgentChrome ? (
          <View style={styles.urgentScrollHeader}>
            <HomeQuickDealBadges
              replaceOnNavigate
              excludePlanId={activeHomepageSectionId}
            />
            <View style={styles.urgentTopBar}>
              <TouchableOpacity
                style={styles.urgentLocationRow}
                onPress={() => router.push("/selectLocation")}
                activeOpacity={0.7}
              >
                <Image
                  source={imagePath.locationFillIcon}
                  style={styles.urgentLocationPin}
                />
                <View style={styles.urgentLocationTextWrap}>
                  <Text style={styles.urgentLocationLabel}>Location</Text>
                  <View style={styles.urgentLocationValueRow}>
                    <Text
                      style={styles.urgentLocationText}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {locationAddress || "Srinagar"}
                    </Text>
                    <Text style={styles.urgentLocationCaret}>▾</Text>
                  </View>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.urgentNotificationButton}
                onPress={() => router.push("/NotificationScreen")}
              >
                <Image
                  source={imagePath.notificationIcon}
                  style={styles.urgentNotificationIcon}
                />
              </TouchableOpacity>
            </View>
            <SearchBar
              variant="home"
              placeholder="Search urgent delivery"
              value={urgentSearchText}
              onChangeText={setUrgentSearchText}
            />
          </View>
        ) : null}
        <View style={styles.skeletonGrid}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.productItem}>
              <ProductCardSkeleton />
            </View>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  const handleBackPress = () => {
    goBackWithinApp();
  };

  const handleFilterPress = () => {
    setFilterVisible(true);
  };

  const handleFilterClose = () => {
    setFilterVisible(false);
  };

  const hasExplicitSheetFilters = useCallback(
    (filters: SearchResultFilters) => {
      const [minPrice, maxPrice] = filters.priceRange || [
        0,
        Number.POSITIVE_INFINITY,
      ];
      return (
        (filters.categoryIds?.length ?? 0) > 0 ||
        (filters.subcategoryIds?.length ?? 0) > 0 ||
        (filters.colors?.length ?? 0) > 0 ||
        (filters.sizes?.length ?? 0) > 0 ||
        (filters.brands?.length ?? 0) > 0 ||
        (filters.conditions?.length ?? 0) > 0 ||
        !!filters.inStock ||
        (filters.minRating ?? 0) > 0 ||
        minPrice > 0 ||
        maxPrice < 1000
      );
    },
    [],
  );

  const buildScopedFilters = useCallback(
    (filters: SearchResultFilters): SearchResultFilters => {
      const isSearchRoute = !!(
        searchQuery &&
        !homepageSectionId &&
        !promotionSectionId &&
        !categoryId &&
        !subcategoryId &&
        !merchantId
      );
      const baseFilters = {
        ...filters,
        searchQuery: isSearchRoute ? searchQuery : undefined,
      };

      if (hasExplicitSheetFilters(filters)) {
        return {
          ...baseFilters,
          categoryIds:
            filters.categoryIds && filters.categoryIds.length > 0
              ? filters.categoryIds
              : sectionCategoryId
                ? [sectionCategoryId]
                : filters.categoryIds,
        };
      }

      if (sectionCategoryId) {
        return {
          ...baseFilters,
          categoryIds: [sectionCategoryId],
        };
      }

      return {
        ...baseFilters,
        homepageSectionId: homepageSectionId || undefined,
        promotionSectionId: promotionSectionId || undefined,
        routeCategoryId: categoryId || undefined,
        routeSubcategoryId: subcategoryId || undefined,
        routeMerchantId: merchantId || undefined,
      };
    },
    [
      searchQuery,
      homepageSectionId,
      promotionSectionId,
      categoryId,
      subcategoryId,
      merchantId,
      sectionCategoryId,
      hasExplicitSheetFilters,
    ],
  );

  const handleFilterApply = (filters: SearchResultFilters) => {
    console.log("SearchResults: Applying filters:", filters);
    console.log("SearchResults: Current searchQuery:", searchQuery);
    console.log(
      "SearchResults: Current searchResults count:",
      searchResults.length,
    );
    console.log("SearchResults: Category IDs being sent:", filters.categoryIds);
    console.log(
      "SearchResults: Category IDs type:",
      typeof filters.categoryIds,
    );
    console.log(
      "SearchResults: Category IDs length:",
      filters.categoryIds?.length,
    );

    try {
      // Ensure searchQuery is included in filters when applying
      const filtersWithSearch = buildScopedFilters(filters);

      // Apply filters to the current search results
      if (filterProductsPaginatedByCriteria) {
        console.log(
          "SearchResults: Calling filterProductsPaginatedByCriteria with filters (including searchQuery)",
        );
        // Reset pagination and fetch first page
        resetFilterPaginationState();
        filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, filtersWithSearch);
        setUserFiltersApplied(true);
      } else {
        console.log(
          "SearchResults: filterProductsPaginatedByCriteria is not available",
        );
      }
      setFilterVisible(false);
    } catch (error) {
      console.error("SearchResults: Error applying filters:", error);
    }
  };

  const handleFilterReset = () => {
    console.log("Reset filters");
    setUserFiltersApplied(false);
    // Clear filtered results and show original search results
    clearFilters();
    resetFilterPaginationState();
    // Restore current route context after clearing filters.
    if (promotionSectionId && filterProductsPaginatedByCriteria) {
      filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
        promotionSectionId,
      });
      return;
    }
    if (sectionCategoryId && filterProductsPaginatedByCriteria) {
      filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
        categoryIds: [sectionCategoryId],
      });
      return;
    }
    if (homepageSectionId && filterProductsPaginatedByCriteria) {
      filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, {
        homepageSectionId,
      });
      return;
    }
    if (
      filterProductsPaginatedByCriteria &&
      (categoryId || merchantId || subcategoryId)
    ) {
      const routeFilters = buildScopedFilters({
        categoryIds: categoryId ? [categoryId] : undefined,
        subcategoryIds: subcategoryId ? [subcategoryId] : undefined,
        merchantId: merchantId || undefined,
      });
      filterProductsPaginatedByCriteria(1, ITEMS_PER_PAGE, routeFilters);
      return;
    }
    if (searchQuery && searchProductsPaginatedByQuery) {
      resetSearchPaginationState();
      searchProductsPaginatedByQuery(1, ITEMS_PER_PAGE, searchQuery);
    }
  };

  const handleViewToggle = () => {
    // TODO: Implement view toggle functionality
    console.log("View toggle pressed");
  };

  const renderProductItem = useCallback(
    ({ item }: { item: any; index: number }) => {
      const productIsSaved = isProductSaved(item.id);

      return (
        <View style={styles.productItem}>
          <ProductCard
            product={item}
            isAuthenticated={!!isAuthenticated}
            toggleSaveProduct={toggleSaveProduct}
            isSaved={productIsSaved}
            variant="grid"
            urgentDeliveryId={
              isUrgentDeliverySection ? activeHomepageSectionId : null
            }
          />
        </View>
      );
    },
    [
      isAuthenticated,
      isProductSaved,
      toggleSaveProduct,
      isUrgentDeliverySection,
      activeHomepageSectionId,
    ],
  );
  // Get the search query to display in the title
  let displayTitle = "Search Results";
  if (promotionSectionTitle) {
    displayTitle = promotionSectionTitle;
  } else if (homepageSectionTitle) {
    displayTitle = homepageSectionTitle;
  } else if (subcategoryName) {
    displayTitle = subcategoryName;
  } else if (searchQuery) {
    displayTitle = searchQuery;
  } else if (categoryName && merchantName) {
    displayTitle = `${categoryName} - ${merchantName}`;
  } else if (categoryName) {
    displayTitle = categoryName;
  } else if (merchantName) {
    displayTitle = merchantName;
  } else if (categoryId && merchantId) {
    displayTitle = "Category & Merchant";
  } else if (categoryId) {
    displayTitle = "Category";
  } else if (subcategoryId) {
    displayTitle = "Subcategory";
  } else if (merchantId) {
    displayTitle = "Merchant";
  }

  // Section / urgent / promotion listings use filter pagination → filteredResults
  const isSectionListing = !!(homepageSectionId || promotionSectionId);
  const hasActiveFilters =
    activeFilters && Object.keys(activeFilters).length > 0;
  const isFiltered = !!(hasActiveFilters || isSectionListing);
  const resultsToShow = isFiltered ? filteredResults : searchResults;

  // Determine pagination state based on current view
  const hasMore = isFiltered ? filterHasMore : searchHasMore;
  const isLoadingMore = isFiltered ? filterIsLoadingMore : searchIsLoadingMore;

  // Handle load more when scrolling to end
  const handleLoadMore = useCallback(() => {
    if (hasMore && !isLoadingMore && !loading) {
      if (isFiltered || homepageSectionId || promotionSectionId) {
        loadMoreFilteredResults(ITEMS_PER_PAGE);
      } else if (searchQuery) {
        loadMoreSearchResults(ITEMS_PER_PAGE);
      }
    }
  }, [
    hasMore,
    isLoadingMore,
    loading,
    isFiltered,
    loadMoreFilteredResults,
    loadMoreSearchResults,
    searchQuery,
    promotionSectionId,
    homepageSectionId,
  ]);

  // Render footer component for loading indicator
  const renderFooter = useCallback(() => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isLoadingMore, colors.primary]);

  // Ensure resultsToShow is always an array
  const safeResultsToShow = Array.isArray(resultsToShow) ? resultsToShow : [];

  const displayResults = safeResultsToShow;

  const availableCategoryIdsForFilters = useMemo(() => {
    const baseResults = Array.isArray(searchResults) ? searchResults : [];
    const ids = new Set<string>();
    baseResults.forEach((product: any) => {
      if (typeof product?.category_id === "string" && product.category_id) {
        ids.add(product.category_id);
      }
    });
    return Array.from(ids);
  }, [searchResults]);

  // Total items count (not just the loaded slice).
  // When filters are active, prefer filterTotalCount even on section routes — otherwise
  // homepage/promotion flows would show only the loaded page size.
  const totalItemsRaw = isFiltered
    ? filterTotalCount
    : promotionSectionId || homepageSectionId
      ? displayResults.length
      : searchTotalCount;
  const totalItems =
    typeof totalItemsRaw === "number" && totalItemsRaw > 0
      ? totalItemsRaw
      : displayResults.length;

  const expectsResults = !!(
    searchQuery ||
    promotionSectionId ||
    homepageSectionId ||
    subcategoryId ||
    categoryId ||
    merchantId
  );
  // A section View All must not paint the home-row preview or a previous list.
  const sectionWaiting =
    !!(homepageSectionId || promotionSectionId) &&
    !showUrgentChrome &&
    !listSettled;
  const isListLoading =
    sectionWaiting ||
    ((loading || (expectsResults && !listSettled)) &&
      displayResults.length === 0);

  const urgentQuickDealBadges = showUrgentChrome ? (
    <HomeQuickDealBadges
      replaceOnNavigate
      excludePlanId={activeHomepageSectionId}
    />
  ) : null;

  const resultsCountBlock = (
    <View
      style={[
        styles.resultsCount,
        showUrgentChrome && styles.resultsCountBelowBanner,
      ]}
    >
      <Text style={[styles.resultsText, { color: colors.secondaryText }]}>
        {totalItems} Items
      </Text>
      {!promotionSectionId && !homepageSectionId && searchQuery && (
        <Text style={[styles.searchQueryText, { color: colors.secondaryText }]}>
          for &quot;{searchQuery}&quot;
        </Text>
      )}
      {homepageSectionId && homepageSectionTitle && (
        <Text style={[styles.searchQueryText, { color: colors.secondaryText }]}>
          {urgentSearchText.trim()
            ? `for "${urgentSearchText.trim()}" in ${homepageSectionTitle}`
            : `in ${homepageSectionTitle}`}
        </Text>
      )}
      {subcategoryId && subcategoryName && (
        <Text style={[styles.searchQueryText, { color: colors.secondaryText }]}>
          in {subcategoryName}
        </Text>
      )}
      {isFiltered && userFiltersApplied && (
        <Text style={[styles.filteredText, { color: colors.primary }]}>
          (Filtered)
        </Text>
      )}
    </View>
  );

  const urgentDeliveryBannerHeader =
    showUrgentChrome && urgentDeliveryBanner ? (
      <View style={styles.urgentBannerContainer}>
        <Image
          source={{ uri: urgentDeliveryBanner }}
          style={styles.urgentBannerImage}
          resizeMode="cover"
        />
      </View>
    ) : null;

  const urgentAreaNotice = (
    <UrgentAreaNotice visible={showUrgentChrome && isFarFromUrgentLocation} />
  );

  const urgentLocationSearchChrome = showUrgentChrome ? (
    <>
      <View style={styles.urgentTopBar}>
        <TouchableOpacity
          style={styles.urgentLocationRow}
          onPress={() => router.push("/selectLocation")}
          activeOpacity={0.7}
        >
          <Image
            source={imagePath.locationFillIcon}
            style={styles.urgentLocationPin}
          />
          <View style={styles.urgentLocationTextWrap}>
            <Text style={styles.urgentLocationLabel}>Location</Text>
            <View style={styles.urgentLocationValueRow}>
              <Text
                style={styles.urgentLocationText}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {locationAddress || "Srinagar"}
              </Text>
              <Text style={styles.urgentLocationCaret}>▾</Text>
            </View>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.urgentNotificationButton}
          onPress={() => router.push("/NotificationScreen")}
        >
          <Image
            source={imagePath.notificationIcon}
            style={styles.urgentNotificationIcon}
          />
        </TouchableOpacity>
      </View>
      <SearchBar
        variant="home"
        placeholder="Search urgent delivery"
        value={urgentSearchText}
        onChangeText={setUrgentSearchText}
      />
    </>
  ) : null;

  const urgentListHeader = showUrgentChrome ? (
    <View>
      <View style={styles.urgentScrollHeader}>
        {urgentQuickDealBadges}
        {urgentLocationSearchChrome}
      </View>
      {urgentDeliveryBannerHeader}
      {resultsCountBlock}
    </View>
  ) : null;

  const urgentDeliveryBannerStandalone = urgentDeliveryBannerHeader ? (
    <View style={styles.urgentBannerOuter}>{urgentDeliveryBannerHeader}</View>
  ) : null;

  // Hide filter for urgent pages and while urgent status is still loading
  const headerFilterButton = showFilterButton ? (
    <View style={styles.headerActions}>
      <TouchableOpacity style={styles.actionButton} onPress={handleFilterPress}>
        <Image
          source={imagePath.filterIcon || imagePath.searchIcon}
          style={styles.actionIcon}
          resizeMode="contain"
        />
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.headerActionsPlaceholder} />
  );

  const searchModal = searchModalVisible ? (
    <SearchModal
      visible
      onClose={() => setSearchModalVisible(false)}
      onSearch={() => {}}
    />
  ) : null;

  const headerStyle = [
    styles.header,
    showUrgentChrome
      ? {
          backgroundColor: HOME_CREAM,
          paddingTop: insets.top + heightToDp(2),
        }
      : null,
  ];
  const pageBackground = showUrgentChrome
    ? HOME_CREAM
    : colors.background;

  const pageHeader = (
    <View style={headerStyle}>
      <BackButton onPress={handleBackPress} />
      <Text
        style={[
          styles.title,
          { color: colors.darkText, marginLeft: widthToDp(5) },
        ]}
      >
        {displayTitle}
      </Text>
      {headerFilterButton}
    </View>
  );

  let pageBody: React.ReactNode;
  if (isListLoading) {
    pageBody = (
      <>
        {showUrgentChrome ? (
          <View style={styles.urgentScrollHeader}>
            {urgentQuickDealBadges}
            {urgentLocationSearchChrome}
          </View>
        ) : null}
        {urgentDeliveryBannerStandalone}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
            Loading
          </Text>
        </View>
      </>
    );
  } else if (error) {
    pageBody = (
      <>
        {urgentQuickDealBadges}
        {urgentLocationSearchChrome}
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: colors.error }]}>
            Error: {error}
          </Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={() =>
              searchQuery &&
              searchProductsByQuery &&
              searchProductsByQuery(searchQuery)
            }
          >
            <Text
              style={[styles.retryButtonText, { color: colors.buttonText }]}
            >
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  } else if (displayResults.length === 0 && expectsResults) {
    pageBody = (
      <>
        {urgentQuickDealBadges}
        {urgentLocationSearchChrome}
        {urgentDeliveryBannerStandalone}
        {isUrgentDeliverySection ? resultsCountBlock : null}
        <View style={styles.noResultsContainer}>
          <Text style={[styles.noResultsText, { color: colors.secondaryText }]}>
            {showUrgentChrome && urgentSearchText.trim()
              ? `No urgent delivery items match "${urgentSearchText.trim()}"`
              : isFiltered
              ? "No products match your filters"
              : promotionSectionId}
                ? `No products found in ${
                    promotionSectionTitle || "this promotion"
                  }`
                : homepageSectionId
                  ? `No products found in ${homepageSectionTitle || "this section"}`
                  : subcategoryId
                    ? `No products found in ${subcategoryName || "this subcategory"}`
                    : `No products found for ${searchQuery}`}
          </Text>
          <Text
            style={[styles.noResultsSubtext, { color: colors.secondaryText }]}
          >
            {showUrgentChrome && urgentSearchText.trim()
              ? "Only items in this urgent delivery are searched"
              : isFiltered
              ? "Try adjusting your filter criteria"
              : promotionSectionId}
                ? "This promotion section may have ended or has no available products"
                : homepageSectionId
                  ? "This section may have ended or has no available products"
                  : subcategoryId
                    ? "This subcategory may have no available products"
                    : "Try searching with different keywords or browse our categories"}
          </Text>
        </View>
      </>
    );
  } else {
    pageBody = (
      <>
        {!isUrgentDeliverySection ? (
          <>
            {urgentQuickDealBadges}
            {urgentLocationSearchChrome}
            {resultsCountBlock}
          </>
        ) : null}
        <FlatList
          style={styles.productFlatList}
          data={displayResults}
          renderItem={renderProductItem}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.productRow}
          contentContainerStyle={[
            styles.productList,
            {
              paddingBottom: aboveTabBar
                ? heightToDp(10)
                : Math.max(insets.bottom, heightToDp(2)) + heightToDp(12),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={!isUrgentDeliverySection}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={5}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListHeaderComponent={isUrgentDeliverySection ? urgentListHeader : null}
          ListFooterComponent={renderFooter}
        />
      </>
    );
  }

  return (
    <SafeAreaView
      edges={showUrgentChrome ? (aboveTabBar ? [] : ["bottom"]) : undefined}
      style={[styles.container, { backgroundColor: pageBackground }]}
    >
      {pageHeader}
      {pageBody}
      <FilterBottomSheet
        visible={filterVisible}
        onClose={handleFilterClose}
        onApply={handleFilterApply}
        onReset={handleFilterReset}
        searchQuery={searchQuery}
        availableCategoryIds={availableCategoryIdsForFilters}
      />
      {searchModal}
      {urgentAreaNotice}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
  },

  title: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4), // 24px
    // lineHeight: widthToDp(9.6)     , // 36px (1.5em)
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    gap: widthToDp(2.67), // 10px
  },
  headerActionsPlaceholder: {
    width: widthToDp(6.4),
    height: widthToDp(6.4),
  },
  urgentTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(6.93),
    paddingTop: heightToDp(0.5),
    paddingBottom: heightToDp(0.5),
  },
  urgentLocationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.13),
    flex: 1,
    minWidth: 0,
    marginRight: widthToDp(3),
  },
  urgentLocationTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  urgentLocationPin: {
    width: widthToDp(4.27),
    height: widthToDp(5.47),
  },
  urgentLocationValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.07),
    minWidth: 0,
    flex: 1,
  },
  urgentLocationCaret: {
    fontSize: widthToDp(2.67),
    color: "#323135",
    flexShrink: 0,
  },
  urgentLocationLabel: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "SF Pro Display",
  },
  urgentLocationText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  urgentNotificationButton: {
    width: widthToDp(11.73),
    height: widthToDp(11.73),
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  urgentNotificationIcon: {
    width: widthToDp(6.4),
    height: widthToDp(6.4),
  },
  actionButton: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
    justifyContent: "center",
    alignItems: "center",
  },
  actionIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  resultsCount: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(1.5),
    marginBottom: heightToDp(2), // 16px
  },
  resultsCountBelowBanner: {
    paddingHorizontal: 0,
    paddingTop: heightToDp(0.5),
    marginBottom: heightToDp(1.5),
  },
  resultsText: {
    fontFamily: "Poppins",
    fontWeight: "500",
    fontSize: widthToDp(4.8), // 18px
    // lineHeight: 27, // 1.5em
    letterSpacing: 0.2, // 1.11%
  },
  searchQueryText: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: widthToDp(3.73), // 14px
    // lineHeight: 21,
    letterSpacing: 0.2,
    marginTop: heightToDp(0.5), // 4px
  },
  filteredText: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: widthToDp(3.73), // 14px
    //  lineHeight: 21,
    letterSpacing: 0.2,
    marginTop: heightToDp(0.5), // 4px
  },
  productList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // 32px
  },
  urgentScrollHeader: {
    marginHorizontal: -widthToDp(5.33),
    marginBottom: heightToDp(0.5),
  },
  productFlatList: {
    flex: 1,
  },
  productRow: {
    justifyContent: "space-between",
    marginBottom: heightToDp(4), // 32px
  },
  productItem: {
    width: widthToDp(42.67), // 160px
  },
  skeletonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(2),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4), // 16px
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  errorText: {
    fontSize: widthToDp(4.8), // 18px
    fontFamily: "Poppins",
    fontWeight: "500",
    textAlign: "center",
    marginBottom: heightToDp(2),
  },
  retryButton: {
    paddingVertical: heightToDp(1.5),
    paddingHorizontal: widthToDp(10),
    borderRadius: widthToDp(2),
  },
  retryButtonText: {
    fontSize: widthToDp(4.8), // 18px
    fontFamily: "Poppins",
    fontWeight: "600",
  },
  noResultsContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  noResultsText: {
    fontSize: widthToDp(4.8), // 18px
    fontFamily: "Poppins",
    fontWeight: "500",
    textAlign: "center",
    marginBottom: heightToDp(1),
  },
  noResultsSubtext: {
    fontSize: widthToDp(3.73), // 14px
    fontFamily: "Poppins",
    fontWeight: "400",
    textAlign: "center",
    paddingHorizontal: widthToDp(5),
  },
  footerLoader: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
    justifyContent: "center",
  },
  urgentBannerOuter: {
    paddingHorizontal: widthToDp(5.33),
  },
  urgentBannerContainer: {
    width: "100%",
    marginTop: heightToDp(1.5),
    marginBottom: heightToDp(2),
    overflow: "hidden",
    borderRadius: widthToDp(2.5),
  },
  urgentBannerImage: {
    width: "100%",
    height: widthToDp(42),
  },
});

const shellStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33),
    paddingVertical: heightToDp(1.2),
  },
  title: {
    flex: 1,
    marginLeft: widthToDp(4),
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(5.2),
    color: "#323135",
  },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

function firstRouteParam(value?: string | string[]) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() || "";
}

/** Android waits for this screen's first render before the push can finish. */
function SearchResultsShell() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ searchQuery?: string | string[] }>();
  const title = firstRouteParam(params.searchQuery) || "Products";

  return (
    <View style={[shellStyles.screen, { paddingTop: insets.top }]}>
      <View style={shellStyles.header}>
        <BackButton onPress={() => goBackWithinApp()} />
        <Text style={shellStyles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={shellStyles.body}>
        <ActivityIndicator size="large" color="#5C843C" />
      </View>
    </View>
  );
}

export default function SearchResults() {
  const [ready, setReady] = useState(Platform.OS !== "android");

  useEffect(() => {
    if (ready) return;
    let alive = true;
    const showListing = () => {
      if (alive) setReady(true);
    };
    const handle = InteractionManager.runAfterInteractions(showListing);
    const timer = setTimeout(showListing, 180);
    return () => {
      alive = false;
      handle.cancel();
      clearTimeout(timer);
    };
  }, [ready]);

  if (!ready) {
    return <SearchResultsShell />;
  }

  return <SearchResultsListing />;
}
