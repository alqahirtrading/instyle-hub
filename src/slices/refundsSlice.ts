import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  createRefundRequest,
  fetchMerchantRefundRequests,
  fetchRefundRequestById,
  fetchUserRefundRequests,
} from "../actions/refundActions";
import { logout } from "../actions/authActions";
import { RefundRequestWithItems } from "../types/refunds";

interface RefundsState {
  refundRequests: RefundRequestWithItems[];
  merchantRefundRequests: RefundRequestWithItems[];
  currentRefundRequest: RefundRequestWithItems | null;
  loading: boolean;
  error: string | null;
}

const initialState: RefundsState = {
  refundRequests: [],
  merchantRefundRequests: [],
  currentRefundRequest: null,
  loading: false,
  error: null,
};

const refundsSlice = createSlice({
  name: "refunds",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setCurrentRefundRequest: (
      state,
      action: PayloadAction<RefundRequestWithItems | null>
    ) => {
      state.currentRefundRequest = action.payload;
    },
    clearCurrentRefundRequest: (state) => {
      state.currentRefundRequest = null;
    },
  },
  extraReducers: (builder) => {
    // Create refund request
    builder
      .addCase(createRefundRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createRefundRequest.fulfilled, (state, action) => {
        state.loading = false;
        state.refundRequests.unshift(action.payload);
        state.currentRefundRequest = action.payload;
      })
      .addCase(createRefundRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch user refund requests
    builder
      .addCase(fetchUserRefundRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserRefundRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.refundRequests = action.payload;
      })
      .addCase(fetchUserRefundRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch refund request by ID
    builder
      .addCase(fetchRefundRequestById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRefundRequestById.fulfilled, (state, action) => {
        state.loading = false;
        state.currentRefundRequest = action.payload;
        // Update in list if exists
        const index = state.refundRequests.findIndex(
          (r) => r.id === action.payload.id
        );
        if (index !== -1) {
          state.refundRequests[index] = action.payload;
        } else {
          state.refundRequests.unshift(action.payload);
        }
      })
      .addCase(fetchRefundRequestById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch merchant refund requests
    builder
      .addCase(fetchMerchantRefundRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMerchantRefundRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.merchantRefundRequests = action.payload;
      })
      .addCase(fetchMerchantRefundRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const {
  clearError,
  setCurrentRefundRequest,
  clearCurrentRefundRequest,
} = refundsSlice.actions;
export default refundsSlice.reducer;
