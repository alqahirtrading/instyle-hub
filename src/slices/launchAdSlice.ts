import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { fetchActiveLaunchAd } from "../actions/launchAdActions";
import { logout } from "../actions/authActions";
import { LaunchAd, LaunchAdHomeRoute } from "../types/launchAds";

interface LaunchAdState {
  activeAd: LaunchAd | null;
  homeRoute: LaunchAdHomeRoute;
  loading: boolean;
  error: string | null;
}

const initialState: LaunchAdState = {
  activeAd: null,
  homeRoute: "/(tabs)",
  loading: false,
  error: null,
};

const launchAdSlice = createSlice({
  name: "launchAds",
  initialState,
  reducers: {
    setActiveLaunchAd: (
      state,
      action: PayloadAction<{ ad: LaunchAd; homeRoute: LaunchAdHomeRoute }>
    ) => {
      state.activeAd = action.payload.ad;
      state.homeRoute = action.payload.homeRoute;
      state.loading = false;
      state.error = null;
    },
    clearActiveLaunchAd: (state) => {
      state.activeAd = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveLaunchAd.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchActiveLaunchAd.fulfilled, (state, action) => {
        state.loading = false;
        state.activeAd = action.payload;
        state.error = null;
      })
      .addCase(fetchActiveLaunchAd.rejected, (state, action) => {
        state.loading = false;
        state.activeAd = null;
        state.error = action.payload || "Failed to fetch launch ad";
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { setActiveLaunchAd, clearActiveLaunchAd } = launchAdSlice.actions;
export default launchAdSlice.reducer;
