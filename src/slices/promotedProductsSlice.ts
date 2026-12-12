import { createSlice } from "@reduxjs/toolkit";
import { PromotedProduct } from "../types/promotedProducts";
import { fetchPromotedProducts } from "../actions/promotedProductsActions";
import { logout } from "../actions/authActions";

interface PromotedProductsState {
  promotedProducts: PromotedProduct[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: PromotedProductsState = {
  promotedProducts: [],
  loading: false,
  error: null,
  lastFetched: null,
};

const promotedProductsSlice = createSlice({
  name: "promotedProducts",
  initialState,
  reducers: {
    clearPromotedProducts: (state) => {
      state.promotedProducts = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPromotedProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPromotedProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.promotedProducts = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchPromotedProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch promoted products";
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearPromotedProducts } = promotedProductsSlice.actions;
export default promotedProductsSlice.reducer;
