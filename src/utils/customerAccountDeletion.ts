import { SupabaseUrl } from "../../constants/ApiUtills";
import supabase from "../../constants/supabase";

export const ACTIVE_ORDER_STATUSES = [
  "pending",
  "ongoing",
  "packing",
  "picked",
  "in_transit",
  "assigning_delivery",
] as const;

export type DeletedAccountOffer = "restore" | "fresh" | null;

export function getDeletedAccountOffer(profile: {
  status?: string | null;
  deletion_grace_ends_at?: string | null;
} | null): DeletedAccountOffer {
  if (!profile || profile.status !== "deleted") return null;
  const ends = profile.deletion_grace_ends_at
    ? new Date(profile.deletion_grace_ends_at).getTime()
    : 0;
  if (ends && ends >= Date.now()) return "restore";
  return "fresh";
}

export async function countActiveCustomerOrders(
  userId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("status", [...ACTIVE_ORDER_STATUSES]);

  if (error) throw error;
  return count ?? 0;
}

async function authFetch(path: string) {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error("No active session");
  }
  const res = await fetch(`${SupabaseUrl}/functions/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      apikey: (await import("../../constants/ApiUtills")).SupabaseKey,
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || json?.message || `HTTP ${res.status}`);
    (err as any).payload = json;
    (err as any).status = res.status;
    throw err;
  }
  return json;
}

/** Prefer soft-delete-user; fall back to delete-user (now soft-delete). */
export async function softDeleteCustomerAccount() {
  try {
    return await authFetch("soft-delete-user");
  } catch (e: any) {
    if (e?.status === 404) {
      return await authFetch("delete-user");
    }
    throw e;
  }
}

export async function restoreCustomerAccount() {
  return authFetch("restore-customer-account");
}

export async function startFreshCustomerAccount() {
  return authFetch("start-fresh-customer");
}

export function isScrubbedCustomerPii(opts: {
  status?: string | null;
  name?: string | null;
  snapshotName?: string | null;
  phone?: string | null;
}): boolean {
  if (opts.status === "deleted") return true;
  const n = (opts.name || opts.snapshotName || "").trim().toLowerCase();
  if (n === "deleted" || n === "deleted customer") return true;
  return false;
}

export function displayNameForCustomer(opts: {
  status?: string | null;
  name?: string | null;
  snapshotName?: string | null;
}): string {
  if (isScrubbedCustomerPii(opts)) return "Deleted customer";
  const n = (opts.name || opts.snapshotName || "").trim();
  return n || "Unknown Customer";
}

export function displayPhoneForCustomer(opts: {
  status?: string | null;
  name?: string | null;
  snapshotName?: string | null;
  phone?: string | null;
}): string | null {
  if (isScrubbedCustomerPii(opts)) return null;
  const phone = (opts.phone || "").trim();
  return phone || null;
}
