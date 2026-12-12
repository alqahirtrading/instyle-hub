import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { logout } from "../actions/authActions";
import { CenterPoint } from "../services/centerPointService";

interface CenterPointState {
  centerPoint: CenterPoint | null;
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: CenterPointState = {
  centerPoint: null,
  loading: false,
  error: null,
  lastFetched: null,
};

const centerPointSlice = createSlice({
  name: "centerPoint",
  initialState,
  reducers: {
    setCenterPoint: (state, action: PayloadAction<CenterPoint | null>) => {
      state.centerPoint = action.payload;
      state.loading = false;
      state.error = null;
      state.lastFetched = Date.now();
    },
    setCenterPointLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
      if (action.payload) {
        state.error = null;
      }
    },
    setCenterPointError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearCenterPoint: (state) => {
      state.centerPoint = null;
      state.loading = false;
      state.error = null;
      state.lastFetched = null;
    },
    updateCenterPoint: (state, action: PayloadAction<CenterPoint>) => {
      state.centerPoint = action.payload;
      state.lastFetched = Date.now();
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout.fulfilled, () => initialState);
  },
});

export const {
  setCenterPoint,
  setCenterPointLoading,
  setCenterPointError,
  clearCenterPoint,
  updateCenterPoint,
} = centerPointSlice.actions;

export default centerPointSlice.reducer;
