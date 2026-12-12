import AsyncStorage from "@react-native-async-storage/async-storage";

const PENDING_CHECKOUT_ORDER_KEY = "@instyle/pending_checkout_order_v2";
/** Legacy key from pay-first recovery */
const LEGACY_PENDING_PAID_KEY = "@instyle/pending_paid_order_v1";

export type PendingCheckoutOrder =
  | {
      type: "awaiting_payment";
      dbOrderId: string;
      orderDisplayId: string | null;
      totalAmount: number;
      paymentMethod: string;
      savedAt: string;
    }
  | {
      type: "paid_unlinked";
      orderData: Record<string, unknown>;
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature?: string;
      totalAmount: number;
      paymentMethod: string;
      savedAt: string;
    };

/** @deprecated Use PendingCheckoutOrder — kept for older call sites */
export type PendingPaidOrderPayload = Extract<
  PendingCheckoutOrder,
  { type: "paid_unlinked" }
>;

export async function savePendingCheckoutOrder(
  payload: PendingCheckoutOrder,
): Promise<void> {
  await AsyncStorage.setItem(PENDING_CHECKOUT_ORDER_KEY, JSON.stringify(payload));
}

export async function getPendingCheckoutOrder(): Promise<PendingCheckoutOrder | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_CHECKOUT_ORDER_KEY);
    if (raw) {
      return JSON.parse(raw) as PendingCheckoutOrder;
    }

    // Migrate legacy pay-first orphan payloads
    const legacy = await AsyncStorage.getItem(LEGACY_PENDING_PAID_KEY);
    if (!legacy) return null;
    const parsed = JSON.parse(legacy) as PendingPaidOrderPayload;
    const migrated: PendingCheckoutOrder = {
      type: "paid_unlinked",
      orderData: parsed.orderData,
      razorpay_order_id: parsed.razorpay_order_id,
      razorpay_payment_id: parsed.razorpay_payment_id,
      razorpay_signature: parsed.razorpay_signature,
      totalAmount: parsed.totalAmount,
      paymentMethod: parsed.paymentMethod,
      savedAt: parsed.savedAt,
    };
    await savePendingCheckoutOrder(migrated);
    await AsyncStorage.removeItem(LEGACY_PENDING_PAID_KEY);
    return migrated;
  } catch {
    return null;
  }
}

export async function clearPendingCheckoutOrder(): Promise<void> {
  await AsyncStorage.multiRemove([
    PENDING_CHECKOUT_ORDER_KEY,
    LEGACY_PENDING_PAID_KEY,
  ]);
}

/** Legacy aliases used by older checkout recovery code */
export async function savePendingPaidOrder(
  payload: Omit<PendingPaidOrderPayload, "type">,
): Promise<void> {
  await savePendingCheckoutOrder({ type: "paid_unlinked", ...payload });
}

export async function getPendingPaidOrder(): Promise<PendingPaidOrderPayload | null> {
  const pending = await getPendingCheckoutOrder();
  if (pending?.type === "paid_unlinked") return pending;
  return null;
}

export async function clearPendingPaidOrder(): Promise<void> {
  await clearPendingCheckoutOrder();
}
