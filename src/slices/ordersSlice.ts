import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  cancelOrder,
  createOrder,
  createUserAddress,
  deleteUserAddress,
  fetchUserAddresses,
  fetchUserOrders,
  fetchUserOrdersPaginated,
  updateOrderPayment,
  updateUserAddress,
} from "../actions/ordersActions";
import { logout } from "../actions/authActions";
import { Order, UserAddress } from "../types/orders";

interface OrdersState {
  addresses: UserAddress[];
  orders: Order[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  currentPage: number;
  error: string | null;
  currentOrder: Order | null;
}

const initialState: OrdersState = {
  addresses: [],
  orders: [],
  loading: false,
  loadingMore: false,
  hasMore: true,
  currentPage: 1,
  error: null,
  currentOrder: null,
};

const ordersSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setCurrentOrder: (state, action: PayloadAction<Order | null>) => {
      state.currentOrder = action.payload;
    },
    clearCurrentOrder: (state) => {
      state.currentOrder = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch addresses
    builder
      .addCase(fetchUserAddresses.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserAddresses.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses = action.payload;
      })
      .addCase(fetchUserAddresses.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Create address
    builder
      .addCase(createUserAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createUserAddress.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses.unshift(action.payload);
      })
      .addCase(createUserAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Update address
    builder
      .addCase(updateUserAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUserAddress.fulfilled, (state, action) => {
        state.loading = false;
        const index = state.addresses.findIndex(
          (addr) => addr.id === action.payload.id
        );
        if (index !== -1) {
          state.addresses[index] = action.payload;
        }
      })
      .addCase(updateUserAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Delete address
    builder
      .addCase(deleteUserAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteUserAddress.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses = state.addresses.filter(
          (addr) => addr.id !== action.payload
        );
      })
      .addCase(deleteUserAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Create order
    builder
      .addCase(createOrder.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createOrder.fulfilled, (state, action) => {
        state.loading = false;
        state.currentOrder = action.payload;
        state.orders.unshift(action.payload);
      })
      .addCase(createOrder.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    builder
      .addCase(updateOrderPayment.fulfilled, (state, action) => {
        const updated = action.payload;
        state.currentOrder = updated;
        const index = state.orders.findIndex((o) => o.id === updated.id);
        if (index !== -1) {
          state.orders[index] = { ...state.orders[index], ...updated };
        }
      });

    // Fetch orders (non-paginated)
    builder
      .addCase(fetchUserOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserOrders.fulfilled, (state, action) => {
        state.loading = false;
        state.orders = action.payload;
      })
      .addCase(fetchUserOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch orders (paginated, used by My Orders infinite scroll)
    builder
      .addCase(fetchUserOrdersPaginated.pending, (state, action) => {
        const page = action.meta.arg?.page ?? 1;
        state.error = null;
        if (page === 1) {
          // First page or refresh: show full loading state
          // Don't clear orders - keep showing previous data during refresh
          state.loading = true;
          state.loadingMore = false;
          state.currentPage = 1;
          state.hasMore = true;
          // Only clear orders if this is truly the first load (no existing orders)
          if (state.orders.length === 0) {
            state.orders = [];
          }
        } else {
          // Subsequent pages: only show loadingMore indicator
          state.loadingMore = true;
        }
      })
      .addCase(fetchUserOrdersPaginated.fulfilled, (state, action) => {
        state.loading = false;
        state.loadingMore = false;
        const { orders, page, hasMore } = action.payload as {
          orders: Order[];
          page: number;
          hasMore: boolean;
        };

        if (page === 1) {
          // Replace orders on first page / refresh
          state.orders = orders;
        } else {
          // Append new orders, avoiding duplicates
          const existingIds = new Set(state.orders.map((o) => o.id));
          const newOrders = orders.filter((o) => !existingIds.has(o.id));
          state.orders = [...state.orders, ...newOrders];
        }

        state.currentPage = page;
        state.hasMore = hasMore;
      })
      .addCase(fetchUserOrdersPaginated.rejected, (state, action) => {
        state.loading = false;
        state.loadingMore = false;
        const page = action.meta.arg?.page ?? 1;
        const errorMessage = action.payload as string;
        
        // Only set error for first page, ignore errors on subsequent pages
        // (they might just mean there are no more orders)
        if (page === 1) {
          // Clean up malformed error messages
          if (errorMessage && !errorMessage.includes('{"') && errorMessage.length < 200) {
            state.error = errorMessage;
          } else {
            state.error = "Failed to fetch orders";
          }
        } else {
          // For subsequent pages, just mark that there are no more
          state.hasMore = false;
          // Don't set error state for page > 1
        }
      });

    // Cancel order
    builder
      .addCase(cancelOrder.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(cancelOrder.fulfilled, (state, action) => {
        state.loading = false;
        // Update the order status in the orders array
        const orderIndex = state.orders.findIndex(
          (order) => order.id === action.payload
        );
        if (orderIndex !== -1) {
          state.orders[orderIndex].status = "cancelled";
        }
        // Clear current order if it was the cancelled one
        if (state.currentOrder?.id === action.payload) {
          state.currentOrder = null;
        }
      })
      .addCase(cancelOrder.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearError, setCurrentOrder, clearCurrentOrder } =
  ordersSlice.actions;
export default ordersSlice.reducer;
