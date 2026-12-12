import {
  addToCart,
  CartItem,
  clearCart,
  decrementQuantity,
  incrementQuantity,
  removeFromCart,
  selectCartItemCount,
  selectCartItems,
  selectCartSubtotal,
  selectCartTotal,
  selectLockedUrgentDeliveryId,
  showUrgentLockNotice,
  updateQuantity,
} from "../src/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { Product } from "../src/types/products";

export type AddToCartResult =
  | { ok: true }
  | { ok: false; reason: "urgent_lock" };

export const useCart = () => {
  const dispatch = useAppDispatch();

  const items = useAppSelector(selectCartItems);
  const itemCount = useAppSelector(selectCartItemCount);
  const total = useAppSelector(selectCartTotal);
  const subtotal = useAppSelector(selectCartSubtotal);
  const lockedUrgentDeliveryId = useAppSelector(selectLockedUrgentDeliveryId);
  const isGuest = useAppSelector((state) => state.auth.isGuest);

  const showUrgentLockPopup = () => {
    dispatch(showUrgentLockNotice());
  };

  const canAddWithUrgentContext = (
    urgentDeliveryId?: string | null,
  ): boolean => {
    // Empty cart: always allowed (lock set on add)
    if (items.length === 0) return true;

    if (lockedUrgentDeliveryId) {
      // Locked cart: only allow adds from the same urgent plan
      if (!urgentDeliveryId || urgentDeliveryId !== lockedUrgentDeliveryId) {
        return false;
      }
      return true;
    }

    // Unlocked cart with items: block adding from a different urgent plan
    if (urgentDeliveryId) {
      return false;
    }

    return true;
  };

  const addItemToCart = (
    product: Product,
    quantity: number = 1,
    selectedSize?: string,
    selectedColor?: string,
    selectedVariant?: any,
    urgentDeliveryId?: string | null,
  ): AddToCartResult => {
    if (!canAddWithUrgentContext(urgentDeliveryId)) {
      showUrgentLockPopup();
      return { ok: false, reason: "urgent_lock" };
    }

    dispatch(
      addToCart({
        product,
        quantity,
        selectedSize,
        selectedColor,
        selectedVariant,
        urgentDeliveryId: urgentDeliveryId ?? null,
      }),
    );
    return { ok: true };
  };

  const removeItemFromCart = (itemId: string) => {
    dispatch(removeFromCart(itemId));
  };

  const updateItemQuantity = (itemId: string, quantity: number) => {
    dispatch(updateQuantity({ itemId, quantity }));
  };

  const incrementItemQuantity = (itemId: string) => {
    dispatch(incrementQuantity(itemId));
  };

  const decrementItemQuantity = (itemId: string) => {
    dispatch(decrementQuantity(itemId));
  };

  const clearAllItems = () => {
    dispatch(clearCart());
  };

  const getItemById = (itemId: string): CartItem | undefined => {
    return items.find((item) => item.id === itemId);
  };

  const isItemInCart = (
    productId: string,
    selectedSize?: string,
    selectedColor?: string,
    selectedVariant?: any,
  ): boolean => {
    return items.some(
      (item) =>
        item.productId === productId &&
        item.selectedSize === selectedSize &&
        item.selectedColor === selectedColor &&
        JSON.stringify(item.selectedVariant) === JSON.stringify(selectedVariant),
    );
  };

  return {
    items,
    itemCount,
    total,
    subtotal,
    lockedUrgentDeliveryId,
    addItemToCart,
    removeItemFromCart,
    updateItemQuantity,
    incrementItemQuantity,
    decrementItemQuantity,
    clearAllItems,
    getItemById,
    isItemInCart,
    isGuest,
    showUrgentLockPopup,
  };
};
