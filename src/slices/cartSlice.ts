import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { logout } from "../actions/authActions";
import { Product } from "../types/products";

// Simple UUID generator for React Native
const generateUUID = (): string => {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export interface CartItem {
  id: string; // Unique UUID for this cart item
  productId: string; // Original product ID
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  selectedVariant?: any;
}

export interface CartState {
  items: CartItem[];
  /** When set, cart is locked to this urgent delivery plan until emptied. */
  lockedUrgentDeliveryId: string | null;
  urgentLockNotice: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: CartState = {
  items: [],
  lockedUrgentDeliveryId: null,
  urgentLockNotice: false,
  loading: false,
  error: null,
};

function clearLockIfEmpty(state: CartState) {
  if (state.items.length === 0) {
    state.lockedUrgentDeliveryId = null;
  }
}

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (
      state,
      action: PayloadAction<{
        product: Product;
        quantity?: number;
        selectedSize?: string;
        selectedColor?: string;
        selectedVariant?: any;
        urgentDeliveryId?: string | null;
      }>
    ) => {
      const {
        product,
        quantity = 1,
        selectedSize,
        selectedColor,
        selectedVariant,
        urgentDeliveryId,
      } = action.payload;

      // Check if item already exists in cart (same product + same variant combination)
      const existingItemIndex = state.items.findIndex(
        (item) =>
          item.productId === product.id &&
          item.selectedSize === selectedSize &&
          item.selectedColor === selectedColor &&
          JSON.stringify(item.selectedVariant) ===
            JSON.stringify(selectedVariant)
      );

      const variantStock =
        selectedVariant && typeof selectedVariant.quantity === "number"
          ? selectedVariant.quantity
          : undefined;
      const productStock =
        typeof product.quantity === "number" && product.quantity > 0
          ? product.quantity
          : undefined;
      const maxQty = variantStock ?? productStock;

      if (existingItemIndex >= 0) {
        const current = state.items[existingItemIndex].quantity;
        if (maxQty != null && current >= maxQty) {
          return;
        }
        const next = current + quantity;
        state.items[existingItemIndex].quantity =
          maxQty != null ? Math.min(next, maxQty) : next;
      } else {
        if (maxQty != null && maxQty <= 0) {
          return;
        }
        const cartItem: CartItem = {
          id: generateUUID(),
          productId: product.id,
          product,
          quantity:
            maxQty != null ? Math.min(quantity, maxQty) : quantity,
          selectedSize,
          selectedColor,
          selectedVariant,
        };
        state.items.push(cartItem);
      }

      // Lock cart to this urgent plan on first add from an urgent listing
      if (urgentDeliveryId && !state.lockedUrgentDeliveryId) {
        state.lockedUrgentDeliveryId = urgentDeliveryId;
      }
    },

    removeFromCart: (state, action: PayloadAction<string>) => {
      const itemId = action.payload;
      state.items = state.items.filter((item) => item.id !== itemId);
      clearLockIfEmpty(state);
    },

    updateQuantity: (
      state,
      action: PayloadAction<{
        itemId: string;
        quantity: number;
      }>
    ) => {
      const { itemId, quantity } = action.payload;
      const itemIndex = state.items.findIndex((item) => item.id === itemId);

      if (itemIndex >= 0) {
        if (quantity <= 0) {
          // Remove item if quantity is 0 or less
          state.items.splice(itemIndex, 1);
        } else {
          // Update quantity
          state.items[itemIndex].quantity = quantity;
        }
      }
      clearLockIfEmpty(state);
    },

    incrementQuantity: (state, action: PayloadAction<string>) => {
      const itemId = action.payload;
      const itemIndex = state.items.findIndex((item) => item.id === itemId);

      if (itemIndex >= 0) {
        const item = state.items[itemIndex];
        const product = item.product;

        // Get available quantity based on variant or product quantity
        let availableQuantity = product.quantity;
        if (product.has_variants && item.selectedVariant) {
          availableQuantity = item.selectedVariant.quantity;
        }

        // Only increment if we haven't reached the limit
        if (item.quantity < availableQuantity) {
          state.items[itemIndex].quantity += 1;
        }
      }
    },

    decrementQuantity: (state, action: PayloadAction<string>) => {
      const itemId = action.payload;
      const itemIndex = state.items.findIndex((item) => item.id === itemId);

      if (itemIndex >= 0) {
        if (state.items[itemIndex].quantity > 1) {
          state.items[itemIndex].quantity -= 1;
        } else {
          // Remove item if quantity would become 0
          state.items.splice(itemIndex, 1);
        }
      }
      clearLockIfEmpty(state);
    },

    clearCart: (state) => {
      state.items = [];
      state.lockedUrgentDeliveryId = null;
    },

    /** Correct stock on a line that was added before the product lookup finished. */
    syncQuickAddDetails: (
      state,
      action: PayloadAction<{
        productId: string;
        quantity?: number;
        variant?: any;
      }>,
    ) => {
      const { productId, quantity, variant } = action.payload;
      let index = -1;
      for (let i = state.items.length - 1; i >= 0; i--) {
        if (
          state.items[i].productId === productId &&
          !state.items[i].selectedVariant
        ) {
          index = i;
          break;
        }
      }
      if (index < 0) return;

      const item = state.items[index];
      if (variant) {
        item.selectedVariant = variant;
        item.selectedSize = variant.size || undefined;
        item.selectedColor = variant.color || undefined;
      }
      const stock =
        typeof variant?.quantity === "number" ? variant.quantity : quantity;
      if (typeof stock === "number") {
        item.product.quantity = stock;
        if (stock <= 0) {
          state.items.splice(index, 1);
          clearLockIfEmpty(state);
          return;
        }
        if (item.quantity > stock) {
          item.quantity = stock;
        }
      }
    },

    setLockedUrgentDeliveryId: (
      state,
      action: PayloadAction<string | null>,
    ) => {
      state.lockedUrgentDeliveryId = action.payload;
    },

    showUrgentLockNotice: (state) => {
      state.urgentLockNotice = true;
    },

    hideUrgentLockNotice: (state) => {
      state.urgentLockNotice = false;
    },

    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },

    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout.fulfilled, () => initialState);
  },
});

// Selectors
export const selectCartItems = (state: { cart: CartState }) => state.cart.items;
export const selectLockedUrgentDeliveryId = (state: { cart: CartState }) =>
  state.cart.lockedUrgentDeliveryId ?? null;
export const selectUrgentLockNotice = (state: { cart: CartState }) =>
  state.cart.urgentLockNotice ?? false;
export const selectCartItemCount = (state: { cart: CartState }) =>
  state.cart.items.reduce((total, item) => total + item.quantity, 0);
export const selectCartTotal = (state: { cart: CartState }) => {
  const isCustomer = state.auth?.userProfile?.user_type === "customer" || state.auth?.userProfile?.is_client === true;
  return state.cart.items.reduce(
    (total, item) => {
      const price = isCustomer && item.product.admin_price !== null && item.product.admin_price !== undefined
        ? item.product.admin_price
        : item.product.price;
      return total + price * item.quantity;
    },
    0
  );
};
export const selectCartSubtotal = (state: { cart: CartState }) => {
  const isCustomer = state.auth?.userProfile?.user_type === "customer" || state.auth?.userProfile?.is_client === true;
  return state.cart.items.reduce(
    (total, item) => {
      const price = isCustomer && item.product.admin_price !== null && item.product.admin_price !== undefined
        ? item.product.admin_price
        : item.product.price;
      return total + price * item.quantity;
    },
    0
  );
};

export const {
  addToCart,
  removeFromCart,
  syncQuickAddDetails,
  updateQuantity,
  incrementQuantity,
  decrementQuantity,
  clearCart,
  setLockedUrgentDeliveryId,
  showUrgentLockNotice,
  hideUrgentLockNotice,
  setLoading,
  setError,
  clearError,
} = cartSlice.actions;

export default cartSlice.reducer;
