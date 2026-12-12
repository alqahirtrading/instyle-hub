import { useCallback, useEffect } from "react";
import {
  fetchProducts,
  fetchProductsByCategory,
  fetchProductsByHomepageSection,
  fetchProductsByPromotionSection,
  fetchProductsPaginated,
  filterProducts,
  filterProductsPaginated,
  searchProducts,
  searchProductsPaginated,
} from "../src/actions/productsActions";
import {
  clearFilteredResults,
  resetFilterPagination,
  resetPagination,
  resetSearchPagination,
} from "../src/slices/productsSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

export const useProducts = ({ autoFetch = true }: { autoFetch?: boolean } = {}) => {
  const dispatch = useAppDispatch();
  const productsState = useAppSelector((state) => state.products);

  const {
    products,
    searchResults,
    filteredResults,
    loading,
    error,
    selectedCategoryId,
    searchQuery,
    activeFilters,
    // Pagination state
    currentPage,
    hasMoreProducts,
    totalProducts,
    isLoadingMore,
    // Search pagination state
    searchCurrentPage,
    searchHasMore,
    searchTotalCount,
    searchIsLoadingMore,
    // Filter pagination state
    filterCurrentPage,
    filterHasMore,
    filterTotalCount,
    filterIsLoadingMore,
    lastFetched,
  } = productsState || {};

  // Auto-fetch full catalog when a screen needs it (e.g. home), using time-based staleness only.
  // Do NOT treat products.length === 0 as stale: search/filter/section views fill searchResults or
  // filteredResults while products may stay empty, which would otherwise dispatch fetchProducts()
  // right after those requests finish and cause loading to flip on again.
  useEffect(() => {
    const STALE_TIME_MS = 5 * 60 * 1000; // 5 minutes
    const now = Date.now();
    const isStale = !lastFetched || now - lastFetched > STALE_TIME_MS;

    if (autoFetch && isStale && !loading && !selectedCategoryId) {
      dispatch(fetchProducts());
    }
  }, [dispatch, loading, selectedCategoryId, lastFetched, autoFetch]);

  const fetchAllProducts = useCallback(() => {
    dispatch(fetchProducts());
  }, [dispatch]);

  const fetchProductsByCategoryId = useCallback(
    (categoryId: string) => {
      dispatch(fetchProductsByCategory(categoryId));
    },
    [dispatch]
  );

  const fetchProductsByPromotionSectionId = useCallback(
    (promotionSectionId: string) => {
      dispatch(fetchProductsByPromotionSection(promotionSectionId));
    },
    [dispatch]
  );

  const fetchProductsByHomepageSectionId = useCallback(
    (homepageSectionId: string) => {
      dispatch(fetchProductsByHomepageSection(homepageSectionId));
    },
    [dispatch]
  );

  const searchProductsByQuery = useCallback(
    (query: string) => {
      if (query.trim()) {
        dispatch(searchProducts(query.trim()));
      }
    },
    [dispatch]
  );

  const filterProductsByCriteria = useCallback(
    (filters: {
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
    }) => {
      dispatch(filterProducts(filters));
    },
    [dispatch]
  );

  const clearFilters = useCallback(() => {
    dispatch(clearFilteredResults());
  }, [dispatch]);

  // Pagination functions
  const fetchProductsPaginatedData = useCallback(
    (page: number, limit: number, categoryId?: string) => {
      dispatch(fetchProductsPaginated({ page, limit, categoryId }));
    },
    [dispatch]
  );

  const loadMoreProducts = useCallback(
    (limit: number = 10) => {
      if (hasMoreProducts && !isLoadingMore) {
        fetchProductsPaginatedData(
          currentPage,
          limit,
          selectedCategoryId || undefined
        );
      }
    },
    [
      hasMoreProducts,
      isLoadingMore,
      currentPage,
      selectedCategoryId,
      fetchProductsPaginatedData,
    ]
  );

  const resetProductsPagination = useCallback(() => {
    dispatch(resetPagination());
  }, [dispatch]);

  // Paginated search functions
  const searchProductsPaginatedByQuery = useCallback(
    (page: number, limit: number, query: string) => {
      if (query.trim()) {
        dispatch(
          searchProductsPaginated({ searchQuery: query.trim(), page, limit })
        );
      }
    },
    [dispatch]
  );

  const loadMoreSearchResults = useCallback(
    (limit: number = 4) => {
      if (searchHasMore && !searchIsLoadingMore && searchQuery) {
        searchProductsPaginatedByQuery(searchCurrentPage, limit, searchQuery);
      }
    },
    [
      searchHasMore,
      searchIsLoadingMore,
      searchQuery,
      searchCurrentPage,
      searchProductsPaginatedByQuery,
    ]
  );

  const resetSearchPaginationState = useCallback(() => {
    dispatch(resetSearchPagination());
  }, [dispatch]);

  // Paginated filter functions
  const filterProductsPaginatedByCriteria = useCallback(
    (
      page: number,
      limit: number,
      filters: {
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
      }
    ) => {
      dispatch(filterProductsPaginated({ filters, page, limit }));
    },
    [dispatch]
  );

  const loadMoreFilteredResults = useCallback(
    (limit: number = 4) => {
      if (filterHasMore && !filterIsLoadingMore && activeFilters) {
        filterProductsPaginatedByCriteria(
          filterCurrentPage,
          limit,
          activeFilters
        );
      }
    },
    [
      filterHasMore,
      filterIsLoadingMore,
      activeFilters,
      filterCurrentPage,
      filterProductsPaginatedByCriteria,
    ]
  );

  const resetFilterPaginationState = useCallback(() => {
    dispatch(resetFilterPagination());
  }, [dispatch]);

  return {
    products: products || [],
    searchResults: searchResults || [],
    filteredResults: filteredResults || [],
    loading: loading || false,
    error: error || null,
    selectedCategoryId: selectedCategoryId || null,
    searchQuery: searchQuery || null,
    activeFilters: activeFilters || null,
    // Pagination state
    currentPage: currentPage || 1,
    hasMoreProducts: hasMoreProducts || false,
    totalProducts: totalProducts || 0,
    isLoadingMore: isLoadingMore || false,
    // Search pagination state
    searchCurrentPage: searchCurrentPage || 1,
    searchHasMore: searchHasMore || false,
    searchTotalCount: searchTotalCount || 0,
    searchIsLoadingMore: searchIsLoadingMore || false,
    // Filter pagination state
    filterCurrentPage: filterCurrentPage || 1,
    filterHasMore: filterHasMore || false,
    filterTotalCount: filterTotalCount || 0,
    filterIsLoadingMore: filterIsLoadingMore || false,
    // Functions
    fetchAllProducts,
    fetchProductsByCategoryId,
    fetchProductsByPromotionSectionId,
    fetchProductsByHomepageSectionId,
    searchProductsByQuery,
    filterProductsByCriteria,
    clearFilters,
    // Pagination functions
    fetchProductsPaginatedData,
    loadMoreProducts,
    resetProductsPagination,
    // Paginated search functions
    searchProductsPaginatedByQuery,
    loadMoreSearchResults,
    resetSearchPaginationState,
    // Paginated filter functions
    filterProductsPaginatedByCriteria,
    loadMoreFilteredResults,
    resetFilterPaginationState,
  };
};
