import { extractPincodeFromText } from "@/src/services/googlePlaces";
import { UserAddress } from "@/src/types/orders";

export function normalizePincodeForComparison(
  value: string | number | null | undefined
): string {
  return String(value ?? "").replace(/\D/g, "").trim();
}

/** Resolve pincode from stored field or embedded in the address string. */
export function resolveAddressPincode(
  address: Pick<UserAddress, "pincode" | "full_address"> | null | undefined
): string | null {
  if (!address) return null;

  const stored = normalizePincodeForComparison(address.pincode);
  if (stored) return stored;

  const fromText = extractPincodeFromText(address.full_address);
  return fromText ? normalizePincodeForComparison(fromText) : null;
}

export function pincodeMatchesList(
  pincode: string | null | undefined,
  pincodes: string[]
): boolean {
  const normalizedPincode = normalizePincodeForComparison(pincode);
  if (!normalizedPincode || pincodes.length === 0) return false;

  return pincodes.some(
    (code) => normalizePincodeForComparison(code) === normalizedPincode
  );
}
