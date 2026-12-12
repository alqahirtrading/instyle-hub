import supabase from "../../constants/supabase";
import {
  clearUrgentListingCache,
  resolveUrgentDeliveryProductIds,
} from "./urgentDeliveryProducts";

const SUPABASE_RANGE_PAGE = 1000;
const ID_CACHE_TTL_MS = 5 * 60 * 1000;

type IdCacheEntry = { ids: string[]; fetchedAt: number };

const idCache = new Map<string, IdCacheEntry>();

async function fetchAllRowsByRange<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  let from = 0;
  for (;;) {
    const to = from + SUPABASE_RANGE_PAGE - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) throw error;
    const batch = data ?? [];
    out.push(...batch);
    if (batch.length < SUPABASE_RANGE_PAGE) break;
    from += SUPABASE_RANGE_PAGE;
  }
  return out;
}

function cacheKey(
  kind: string,
  id: string,
  isCustomer: boolean,
  pincode?: string | null,
) {
  const pin = String(pincode ?? "").replace(/\D/g, "").trim() || "none";
  return `${kind}:${id}:${isCustomer ? "c" : "a"}:pin:${pin}`;
}

function getCachedIds(key: string): string[] | null {
  const entry = idCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > ID_CACHE_TTL_MS) {
    idCache.delete(key);
    return null;
  }
  return entry.ids;
}

function setCachedIds(key: string, ids: string[]) {
  // Never cache empty results — admin may add products moments later, and an
  // empty hit would hide the whole urgent/section listing for the TTL window.
  if (!ids.length) {
    idCache.delete(key);
    return;
  }
  idCache.set(key, { ids, fetchedAt: Date.now() });
}

/** Drop cached section / urgent product ID lists (call on pull-to-refresh). */
export function clearSectionProductIdCache() {
  idCache.clear();
  clearUrgentListingCache();
}

async function fetchActiveProductIdsByField(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
): Promise<string[]> {
  if (values.length === 0) return [];
  const rows = await fetchAllRowsByRange<{ id: string }>((from, to) => {
    let q = supabase
      .from("products")
      .select("id")
      .eq("status", "active")
      .in(field, values);
    if (isCustomer) q = q.not("admin_price", "is", null);
    return q.order("created_at", { ascending: false }).range(from, to);
  });
  return rows.map((row) => row.id).filter(Boolean);
}

function filterBySubcategoryIds(
  products: Array<{ id: string; subcategory_ids?: string[] | null }>,
  subcategoryIds: string[],
): string[] {
  if (subcategoryIds.length === 0) {
    return products.map((p) => p.id);
  }
  return products
    .filter((product) => {
      const ids = product.subcategory_ids;
      if (!ids || !Array.isArray(ids)) return false;
      return subcategoryIds.some((id) => ids.includes(id));
    })
    .map((p) => p.id);
}

/** Resolve eligible product IDs for a homepage section or urgent delivery plan. */
export async function resolveHomepageSectionProductIds(
  homepageSectionId: string,
  isCustomer: boolean,
  pincode?: string | null,
): Promise<string[]> {
  const key = cacheKey("homepage", homepageSectionId, isCustomer, pincode);
  const cached = getCachedIds(key);
  if (cached) return cached;

  const { data: urgentDeliveryData } = await supabase
    .from("urgent_delivery")
    .select("id")
    .eq("id", homepageSectionId)
    .maybeSingle();

  if (urgentDeliveryData) {
    const ids = await resolveUrgentDeliveryProductIds(homepageSectionId, {
      isCustomer,
      pincode,
    });
    setCachedIds(key, ids);
    return ids;
  }

  const productIdSet = new Set<string>();

  const sectionProductRows = await fetchAllRowsByRange<{ product_id: string }>(
    (from, to) =>
      supabase
        .from("homepage_section_products")
        .select("product_id")
        .eq("homepage_section_id", homepageSectionId)
        .order("id", { ascending: true })
        .range(from, to),
  );
  sectionProductRows.forEach((row) => {
    if (row?.product_id) productIdSet.add(row.product_id);
  });

  const [merchantsResult, categoriesResult, subcategoriesResult] =
    await Promise.all([
      supabase
        .from("homepage_section_merchants")
        .select("merchant_id")
        .eq("homepage_section_id", homepageSectionId),
      supabase
        .from("homepage_section_categories")
        .select("category_id")
        .eq("homepage_section_id", homepageSectionId),
      supabase
        .from("homepage_section_subcategories")
        .select("subcategory_id")
        .eq("homepage_section_id", homepageSectionId),
    ]);

  const merchantIds = (merchantsResult.data || []).map((r) => r.merchant_id);
  const categoryIds = (categoriesResult.data || []).map((r) => r.category_id);
  const subcategoryIds = (subcategoriesResult.data || []).map(
    (r) => r.subcategory_id as string,
  );

  const [merchantIdsResolved, categoryIdsResolved] = await Promise.all([
    fetchActiveProductIdsByField("user_id", merchantIds, isCustomer),
    fetchActiveProductIdsByField("category_id", categoryIds, isCustomer),
  ]);
  merchantIdsResolved.forEach((id) => productIdSet.add(id));
  categoryIdsResolved.forEach((id) => productIdSet.add(id));

  let ids = Array.from(productIdSet);

  if (subcategoryIds.length > 0 && ids.length > 0) {
    // Need subcategory_ids to filter — fetch only id + subcategory_ids in chunks
    const filtered: string[] = [];
    const chunkSize = 150;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      let q = supabase
        .from("products")
        .select("id, subcategory_ids")
        .in("id", chunk)
        .eq("status", "active");
      if (isCustomer) q = q.not("admin_price", "is", null);
      const { data } = await q;
      filtered.push(
        ...filterBySubcategoryIds(data || [], subcategoryIds),
      );
    }
    ids = filtered;
  } else if (ids.length > 0 && isCustomer) {
    // Validate customer admin_price for direct product links
    const valid: string[] = [];
    const chunkSize = 150;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const { data } = await supabase
        .from("products")
        .select("id")
        .in("id", chunk)
        .eq("status", "active")
        .not("admin_price", "is", null);
      (data || []).forEach((row) => valid.push(row.id));
    }
    ids = valid;
  }

  setCachedIds(key, ids);
  return ids;
}

/** Resolve eligible product IDs for a promotion / spotlight section. */
export async function resolvePromotionSectionProductIds(
  promotionSectionId: string,
  isCustomer: boolean,
): Promise<string[]> {
  const key = cacheKey("promotion", promotionSectionId, isCustomer);
  const cached = getCachedIds(key);
  if (cached) return cached;

  const productIdSet = new Set<string>();

  const sectionProductRows = await fetchAllRowsByRange<{ product_id: string }>(
    (from, to) =>
      supabase
        .from("promotion_section_products")
        .select("product_id")
        .eq("promotion_section_id", promotionSectionId)
        .order("id", { ascending: true })
        .range(from, to),
  );
  sectionProductRows.forEach((row) => {
    if (row?.product_id) productIdSet.add(row.product_id);
  });

  const [merchantsResult, categoriesResult, subcategoriesResult] =
    await Promise.all([
      supabase
        .from("promotion_section_merchants")
        .select("merchant_id")
        .eq("promotion_section_id", promotionSectionId),
      supabase
        .from("promotion_section_categories")
        .select("category_id")
        .eq("promotion_section_id", promotionSectionId),
      supabase
        .from("promotion_section_subcategories")
        .select("subcategory_id")
        .eq("promotion_section_id", promotionSectionId),
    ]);

  const merchantIds = (merchantsResult.data || []).map((r) => r.merchant_id);
  const categoryIds = (categoriesResult.data || []).map((r) => r.category_id);
  const subcategoryIds = (subcategoriesResult.data || []).map(
    (r) => r.subcategory_id as string,
  );

  const [merchantIdsResolved, categoryIdsResolved] = await Promise.all([
    fetchActiveProductIdsByField("user_id", merchantIds, isCustomer),
    fetchActiveProductIdsByField("category_id", categoryIds, isCustomer),
  ]);
  merchantIdsResolved.forEach((id) => productIdSet.add(id));
  categoryIdsResolved.forEach((id) => productIdSet.add(id));

  let ids = Array.from(productIdSet);

  if (subcategoryIds.length > 0 && ids.length > 0) {
    const filtered: string[] = [];
    const chunkSize = 150;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      let q = supabase
        .from("products")
        .select("id, subcategory_ids")
        .in("id", chunk)
        .eq("status", "active");
      if (isCustomer) q = q.not("admin_price", "is", null);
      const { data } = await q;
      filtered.push(
        ...filterBySubcategoryIds(data || [], subcategoryIds),
      );
    }
    ids = filtered;
  } else if (ids.length > 0 && isCustomer) {
    const valid: string[] = [];
    const chunkSize = 150;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const { data } = await supabase
        .from("products")
        .select("id")
        .in("id", chunk)
        .eq("status", "active")
        .not("admin_price", "is", null);
      (data || []).forEach((row) => valid.push(row.id));
    }
    ids = valid;
  }

  setCachedIds(key, ids);
  return ids;
}

/** Fetch full product rows for a page of IDs, preserving order. */
export async function fetchProductRowsByIds<T extends { id: string }>(
  ids: string[],
  productSelect: string,
  isCustomer: boolean,
  options: { requireAdminPrice?: boolean } = {},
): Promise<T[]> {
  if (ids.length === 0) return [];

  const requireAdminPrice = options.requireAdminPrice ?? isCustomer;
  const byId = new Map<string, T>();
  const chunkSize = 150;
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    let q = supabase
      .from("products")
      .select(productSelect)
      .in("id", chunk)
      .eq("status", "active");
    if (requireAdminPrice) q = q.not("admin_price", "is", null);
    const { data, error } = await q;
    if (error) throw error;
    (data || []).forEach((row: any) => {
      if (row?.id) byId.set(row.id, row as T);
    });
  }

  return ids.map((id) => byId.get(id)).filter(Boolean) as T[];
}
