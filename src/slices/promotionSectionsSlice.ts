import { createSlice } from "@reduxjs/toolkit";
import {
  fetchPromotionSections,
  fetchPromotionSectionsMetadata,
  fetchSpotlightSettings,
} from "../actions/promotionSectionsActions";
import { logout } from "../actions/authActions";
import { PromotionSection } from "../types/promotionSections";

export interface PromotionSectionsState {
  sections: PromotionSection[];
  spotlightAutoScroll: boolean;
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: PromotionSectionsState = {
  sections: [],
  spotlightAutoScroll: false,
  loading: false,
  error: null,
  lastFetched: null,
};

const promotionSectionsSlice = createSlice({
  name: "promotionSections",
  initialState,
  reducers: {
    clearPromotionSections: (state) => {
      state.sections = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Metadata-only fetch (lightweight, used for initial home load)
      .addCase(fetchPromotionSectionsMetadata.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPromotionSectionsMetadata.fulfilled, (state, action) => {
        state.loading = false;
        state.sections = action.payload.sections;
        state.spotlightAutoScroll = action.payload.spotlightAutoScroll;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchPromotionSectionsMetadata.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch promotion sections";
      })
      .addCase(fetchSpotlightSettings.fulfilled, (state, action) => {
        state.spotlightAutoScroll = action.payload;
      })
      // Legacy full fetch (with products)
      .addCase(fetchPromotionSections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPromotionSections.fulfilled, (state, action) => {
        state.loading = false;
        state.sections = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchPromotionSections.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch promotion sections";
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearPromotionSections } = promotionSectionsSlice.actions;
export default promotionSectionsSlice.reducer;

