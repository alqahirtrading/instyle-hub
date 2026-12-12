import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  fetchHomepageSections,
  fetchHomepageSectionsMetadata,
  fetchHomepageSectionProducts,
  fetchHomepageFromEdgeThunk,
  fetchHomepageFromEdgePaginatedThunk,
} from "../actions/homepageSectionsActions";
import { logout } from "../actions/authActions";
import { HomepageSection } from "../types/homepageSections";

export interface HomepageSectionsState {
  sections: HomepageSection[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
  loadingSections: Record<string, boolean>;
  hasMoreSections: boolean;
  currentPage: number;
  isLoadingMoreSections: boolean;
}

const initialState: HomepageSectionsState = {
  sections: [],
  loading: false,
  error: null,
  lastFetched: null,
  loadingSections: {},
  hasMoreSections: false,
  currentPage: 0,
  isLoadingMoreSections: false,
};

const homepageSectionsSlice = createSlice({
  name: "homepageSections",
  initialState,
  reducers: {
    clearHomepageSections: (state) => {
      state.sections = [];
      state.error = null;
      state.loadingSections = {};
    },
    invalidateCache: (state) => {
      // Clear lastFetched to force a refetch
      state.lastFetched = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Handle fetchHomepageSections (full fetch with products - legacy)
      .addCase(fetchHomepageSections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHomepageSections.fulfilled, (state, action) => {
        state.loading = false;
        state.sections = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchHomepageSections.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch homepage sections";
      })
      // Handle fetchHomepageSectionsMetadata (lazy loading - metadata only)
      .addCase(fetchHomepageSectionsMetadata.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHomepageSectionsMetadata.fulfilled, (state, action) => {
        state.loading = false;
        const incomingSections = action.payload;

        // Preserve any products already loaded (e.g. from edge function)
        const existingById: Record<string, HomepageSection> = {};
        state.sections.forEach((section) => {
          existingById[section.id] = section;
        });

        state.sections = incomingSections.map((section) => {
          const existing = existingById[section.id];
          if (section.displayMode === "subcategories") {
            return {
              ...section,
              products: existing?.products ?? section.products ?? [],
              productsLoaded: true,
              subcategories:
                section.subcategories?.length
                  ? section.subcategories
                  : existing?.subcategories ?? [],
            };
          }
          return {
            ...section,
            products: existing?.products ?? section.products ?? [],
            productsLoaded:
              existing?.productsLoaded ?? section.productsLoaded ?? false,
            displayMode: existing?.displayMode ?? section.displayMode,
            categoryIds: section.categoryIds ?? existing?.categoryIds,
            subcategoryIds: section.subcategoryIds ?? existing?.subcategoryIds,
            subcategories: section.subcategories ?? existing?.subcategories,
          };
        });

        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchHomepageSectionsMetadata.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch homepage sections metadata";
      })
      // Handle fetchHomepageSectionProducts (lazy loading - products for specific section)
      .addCase(fetchHomepageSectionProducts.pending, (state, action) => {
        const sectionId = action.meta.arg;
        state.loadingSections[sectionId] = true;
      })
      .addCase(fetchHomepageSectionProducts.fulfilled, (state, action) => {
        const {
          sectionId,
          products,
          displayMode,
          categoryIds,
          subcategoryIds,
          subcategories,
        } = action.payload;
        const sectionIndex = state.sections.findIndex((s) => s.id === sectionId);
        if (sectionIndex !== -1) {
          state.sections[sectionIndex].products = products;
          state.sections[sectionIndex].productsLoaded = true;
          if (displayMode) {
            state.sections[sectionIndex].displayMode = displayMode;
          }
          if (categoryIds) {
            state.sections[sectionIndex].categoryIds = categoryIds;
          }
          if (subcategoryIds) {
            state.sections[sectionIndex].subcategoryIds = subcategoryIds;
          }
          if (subcategories) {
            state.sections[sectionIndex].subcategories = subcategories;
          }
        }
        state.loadingSections[sectionId] = false;
      })
      .addCase(fetchHomepageSectionProducts.rejected, (state, action) => {
        const sectionId = action.meta.arg;
        state.loadingSections[sectionId] = false;
        console.error(`Failed to fetch products for section ${sectionId}:`, action.payload);
      })
      // Reset loading on rehydrate to prevent stuck state from previous session
      .addCase("persist/REHYDRATE" as any, (state) => {
        state.loading = false;
      })
      .addCase(logout.fulfilled, () => initialState);
    // Handle fetchHomepageFromEdgeThunk (edge function-based full fetch)
    builder
      .addCase(fetchHomepageFromEdgeThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHomepageFromEdgeThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.sections = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
        state.loadingSections = {};
      })
      .addCase(fetchHomepageFromEdgeThunk.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || "Failed to fetch homepage sections from edge";
      })
      // Paginated edge fetch: initial load or load more
      .addCase(fetchHomepageFromEdgePaginatedThunk.pending, (state, action) => {
        const append = action.meta.arg.append;
        if (append) {
          state.isLoadingMoreSections = true;
        } else {
          state.loading = true;
          state.error = null;
        }
      })
      .addCase(fetchHomepageFromEdgePaginatedThunk.fulfilled, (state, action) => {
        const { sections: incoming, page, hasMore } = action.payload;
        const append = action.meta.arg.append;

        if (append) {
          // Feed-only pages: append below existing mid-page + prior feed rows.
          state.isLoadingMoreSections = false;
          const existingIds = new Set(state.sections.map((s) => s.id));
          let added = 0;
          const merged = [...state.sections];
          incoming.forEach((section) => {
            if (!existingIds.has(section.id)) {
              existingIds.add(section.id);
              merged.push(section);
              added += 1;
            }
          });
          state.sections = merged;
          state.currentPage = page;
          state.hasMoreSections =
            hasMore && (added > 0 || incoming.length > 0);
        } else {
          // Page 1 replaces: mid-page anchors + first feed page.
          state.loading = false;
          state.sections = incoming;
          state.error = null;
          state.hasMoreSections = hasMore;
          state.isLoadingMoreSections = false;
        }

        state.currentPage = page;
        state.lastFetched = Date.now();
        if (!append) {
          state.loadingSections = {};
        }
      })
      .addCase(fetchHomepageFromEdgePaginatedThunk.rejected, (state, action) => {
        state.loading = false;
        state.isLoadingMoreSections = false;
        state.error =
          action.payload || "Failed to fetch homepage sections from edge";
      });
  },
});

export const { clearHomepageSections, invalidateCache } =
  homepageSectionsSlice.actions;
export default homepageSectionsSlice.reducer;

