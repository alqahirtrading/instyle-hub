import { createSlice } from "@reduxjs/toolkit";
import { fetchBanners } from "../actions/bannerActions";
import { logout } from "../actions/authActions";
import { Banner } from "../types/banners";

interface BannerState {
  banners: Banner[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: BannerState = {
  banners: [],
  loading: false,
  error: null,
  lastFetched: null,
};

const bannerSlice = createSlice({
  name: "banners",
  initialState,
  reducers: {
    clearBanners: (state) => {
      state.banners = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBanners.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBanners.fulfilled, (state, action) => {
        state.loading = false;
        state.banners = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchBanners.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch banners";
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearBanners } = bannerSlice.actions;
export default bannerSlice.reducer;
