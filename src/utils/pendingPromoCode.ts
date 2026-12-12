import AsyncStorage from "@react-native-async-storage/async-storage";

const PENDING_PROMO_CODE_KEY = "pendingPromoCode";

export async function setPendingPromoCode(code: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_PROMO_CODE_KEY, code.trim().toUpperCase());
}

export async function getPendingPromoCode(): Promise<string | null> {
  const value = await AsyncStorage.getItem(PENDING_PROMO_CODE_KEY);
  return value?.trim() || null;
}

export async function clearPendingPromoCode(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_PROMO_CODE_KEY);
}
