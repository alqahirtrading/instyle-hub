import { createSlice, PayloadAction } from "@reduxjs/toolkit";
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
} from "../actions/productsActions";
import { logout } from "../actions/authActions";
import { Product } from "../types/products";

/** Deduplicate products by id so the same product never appears twice in a list. */
function dedupeProductsById(products: Product[]): Product[] {
  const seen = new Set<string>();
  return products.filter((p) => {
    if (!p?.id || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}

export interface ProductsState {
  products: Product[];
  searchResults: Product[];
  filteredResults: Product[];
  loading: boolean;
  error: string | null;
  selectedCategoryId: string | null;
  searchQuery: string | null;
  activeFilters: any;
  // Pagination state
  currentPage: number;
  hasMoreProducts: boolean;
  totalProducts: number;
  isLoadingMore: boolean;
  // Search pagination state
  searchCurrentPage: number;
  searchHasMore: boolean;
  searchTotalCount: number;
  searchIsLoadingMore: boolean;
  // Filter pagination state
  filterCurrentPage: number;
  filterHasMore: boolean;
  filterTotalCount: number;
  filterIsLoadingMore: boolean;
  // Cache metadata
  lastFetched: number | null;
}

const initialState: ProductsState = {
  products: [],
  searchResults: [],
  filteredResults: [],
  loading: false,
  error: null,
  selectedCategoryId: null,
  searchQuery: null,
  activeFilters: null,
  // Pagination state
  currentPage: 1,
  hasMoreProducts: true,
  totalProducts: 0,
  isLoadingMore: false,
  // Search pagination state
  searchCurrentPage: 1,
  searchHasMore: true,
  searchTotalCount: 0,
  searchIsLoadingMore: false,
  // Filter pagination state
  filterCurrentPage: 1,
  filterHasMore: true,
  filterTotalCount: 0,
  filterIsLoadingMore: false,
  lastFetched: null,
};

const productsSlice = createSlice({
  name: "products",
  initialState,
  reducers: {
    setSelectedCategory: (state, action: PayloadAction<string | null>) => {
      state.selectedCategoryId = action.payload;
    },
    clearProducts: (state) => {
      state.products = [];
      state.error = null;
    },
    clearSearchResults: (state) => {
      state.searchResults = [];
      state.searchQuery = null;
    },
    clearFilteredResults: (state) => {
      state.filteredResults = [];
      state.activeFilters = null;
    },
    // Search pagination reducers
    resetSearchPagination: (state) => {
      state.searchCurrentPage = 1;
      state.searchHasMore = true;
      state.searchTotalCount = 0;
      state.searchIsLoadingMore = false;
      state.searchResults = [];
    },
    // Filter pagination reducers
    resetFilterPagination: (state) => {
      state.filterCurrentPage = 1;
      state.filterHasMore = true;
      state.filterTotalCount = 0;
      state.filterIsLoadingMore = false;
      state.filteredResults = [];
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearError: (state) => {
      state.error = null;
    },
    // Pagination reducers
    resetPagination: (state) => {
      state.currentPage = 1;
      state.hasMoreProducts = true;
      state.totalProducts = 0;
      state.isLoadingMore = false;
      state.products = [];
    },
    setLoadingMore: (state, action: PayloadAction<boolean>) => {
      state.isLoadingMore = action.payload;
    },
    // Update a specific product's ratings
    updateProductRatings: (
      state,
      action: PayloadAction<{
        productId: string;
        average_rating?: number;
        review_count?: number;
      }>
    ) => {
      const { productId, average_rating, review_count } = action.payload;

      // Update in products array
      const productIndex = state.products.findIndex((p) => p.id === productId);
      if (productIndex !== -1) {
        if (average_rating !== undefined) {
          state.products[productIndex].average_rating = average_rating;
        }
        if (review_count !== undefined) {
          state.products[productIndex].review_count = review_count;
        }
      }

      // Update in searchResults array
      const searchResultIndex = state.searchResults.findIndex(
        (p) => p.id === productId
      );
      if (searchResultIndex !== -1) {
        if (average_rating !== undefined) {
          state.searchResults[searchResultIndex].average_rating =
            average_rating;
        }
        if (review_count !== undefined) {
          state.searchResults[searchResultIndex].review_count = review_count;
        }
      }

      // Update in filteredResults array
      const filteredResultIndex = state.filteredResults.findIndex(
        (p) => p.id === productId
      );
      if (filteredResultIndex !== -1) {
        if (average_rating !== undefined) {
          state.filteredResults[filteredResultIndex].average_rating =
            average_rating;
        }
        if (review_count !== undefined) {
          state.filteredResults[filteredResultIndex].review_count =
            review_count;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Handle fetchProducts
      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = dedupeProductsById(action.payload ?? []);
        // Cache timestamp for basic staleness checks
        state.lastFetched = Date.now();
        state.error = null;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch products";
      })
      // Handle fetchProductsByCategory
      .addCase(fetchProductsByCategory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProductsByCategory.fulfilled, (state, action) => {
        state.loading = false;
        state.products = dedupeProductsById(action.payload ?? []);
        state.error = null;
      })
      .addCase(fetchProductsByCategory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch products by category";
      })
      // Handle searchProducts
      .addCase(searchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.searchResults = dedupeProductsById(action.payload ?? []);
        state.error = null;
      })
      .addCase(searchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to search products";
      })
      // Handle fetchProductsByPromotionSection
      .addCase(fetchProductsByPromotionSection.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProductsByPromotionSection.fulfilled, (state, action) => {
        state.loading = false;
        state.searchResults = dedupeProductsById(action.payload ?? []);
        state.error = null;
      })
      .addCase(fetchProductsByPromotionSection.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || "Failed to fetch products by promotion section";
      })
      // Handle fetchProductsByHomepageSection
      .addCase(fetchProductsByHomepageSection.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProductsByHomepageSection.fulfilled, (state, action) => {
        state.loading = false;
        state.searchResults = dedupeProductsById(action.payload ?? []);
        state.error = null;
      })
      .addCase(fetchProductsByHomepageSection.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || "Failed to fetch products by homepage section";
      })
      // Handle filterProducts
      .addCase(filterProducts.pending, (state) => {
        console.log("🔄 filterProducts.pending - Setting loading to true");
        state.loading = true;
        state.error = null;
      })
      .addCase(filterProducts.fulfilled, (state, action) => {
        console.log(
          "✅ filterProducts.fulfilled - Setting filtered results:",
          action.payload.length,
          "products"
        );
        console.log(
          "🔍 Filters being stored in activeFilters:",
          action.meta.arg
        );
        state.loading = false;
        state.filteredResults = dedupeProductsById(action.payload ?? []);
        state.activeFilters = action.meta.arg; // Store the filters that were applied
        state.error = null;
        console.log(
          "📊 State updated - filteredResults count:",
          state.filteredResults.length
        );
        console.log("📊 State updated - activeFilters:", state.activeFilters);
      })
      .addCase(filterProducts.rejected, (state, action) => {
        console.log(
          "❌ filterProducts.rejected - Setting error:",
          action.payload
        );
        state.loading = false;
        state.error = action.payload || "Failed to filter products";
      })
      // Handle fetchProductsPaginated
      .addCase(fetchProductsPaginated.pending, (state) => {
        if (state.currentPage === 1) {
          state.loading = true;
        } else {
          state.isLoadingMore = true;
        }
        state.error = null;
      })
      .addCase(fetchProductsPaginated.fulfilled, (state, action) => {
        state.loading = false;
        state.isLoadingMore = false;

        if (state.currentPage === 1) {
          // First page - replace products (dedupe in case API returns duplicates)
          state.products = dedupeProductsById(action.payload.products ?? []);
        } else {
          // Subsequent pages - append and dedupe so same product never appears twice
          state.products = dedupeProductsById([
            ...state.products,
            ...(action.payload.products ?? []),
          ]);
        }

        state.hasMoreProducts = action.payload.hasMore;
        state.totalProducts = action.payload.totalCount;
        state.currentPage = state.currentPage + 1;
        state.error = null;
      })
      .addCase(fetchProductsPaginated.rejected, (state, action) => {
        state.loading = false;
        state.isLoadingMore = false;
        state.error = action.payload || "Failed to fetch paginated products";
      })
      // Handle searchProductsPaginated
      .addCase(searchProductsPaginated.pending, (state) => {
        if (state.searchCurrentPage === 1) {
          state.loading = true;
        } else {
          state.searchIsLoadingMore = true;
        }
        state.error = null;
      })
      .addCase(searchProductsPaginated.fulfilled, (state, action) => {
        state.loading = false;
        state.searchIsLoadingMore = false;

        if (state.searchCurrentPage === 1) {
          // First page - replace search results (dedupe in case API returns duplicates)
          state.searchResults = dedupeProductsById(
            action.payload.products ?? []
          );
        } else {
          const previousCount = state.searchResults.length;
          state.searchResults = dedupeProductsById([
            ...state.searchResults,
            ...(action.payload.products ?? []),
          ]);
          if (state.searchResults.length === previousCount) {
            state.searchHasMore = false;
            state.searchIsLoadingMore = false;
            state.loading = false;
            return;
          }
        }

        state.searchHasMore = action.payload.hasMore;
        state.searchTotalCount = action.payload.totalCount;
        state.searchCurrentPage = state.searchCurrentPage + 1;
        state.error = null;
      })
      .addCase(searchProductsPaginated.rejected, (state, action) => {
        state.loading = false;
        state.searchIsLoadingMore = false;
        state.error = action.payload || "Failed to search products";
      })
      // Handle filterProductsPaginated
      .addCase(filterProductsPaginated.pending, (state) => {
        if (state.filterCurrentPage === 1) {
          state.loading = true;
        } else {
          state.filterIsLoadingMore = true;
        }
        state.error = null;
      })
      .addCase(filterProductsPaginated.fulfilled, (state, action) => {
        state.loading = false;
        state.filterIsLoadingMore = false;

        if (state.filterCurrentPage === 1) {
          // First page - replace filtered results (dedupe in case API returns duplicates)
          state.filteredResults = dedupeProductsById(
            action.payload.products ?? []
          );
          state.activeFilters = action.meta.arg.filters; // Store the filters that were applied
        } else {
          const previousCount = state.filteredResults.length;
          state.filteredResults = dedupeProductsById([
            ...state.filteredResults,
            ...(action.payload.products ?? []),
          ]);
          if (state.filteredResults.length === previousCount) {
            state.filterHasMore = false;
            state.filterIsLoadingMore = false;
            state.loading = false;
            return;
          }
        }

        state.filterHasMore = action.payload.hasMore;
        state.filterTotalCount = action.payload.totalCount;
        state.filterCurrentPage = state.filterCurrentPage + 1;
        state.error = null;
      })
      .addCase(filterProductsPaginated.rejected, (state, action) => {
        state.loading = false;
        state.filterIsLoadingMore = false;
        state.error = action.payload || "Failed to filter products";
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const {
  setSelectedCategory,
  clearProducts,
  clearSearchResults,
  clearFilteredResults,
  setLoading,
  setError,
  clearError,
  resetPagination,
  setLoadingMore,
  resetSearchPagination,
  resetFilterPagination,
  updateProductRatings,
} = productsSlice.actions;
export default productsSlice.reducer;
