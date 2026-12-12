import supabase from "../../constants/supabase";
import { isWithinIndiaDailyWindow } from "./indiaActiveHours.mjs";
import {
  normalizePincodeForComparison,
  pincodeMatchesList,
} from "./deliveryPincode";
import {
  basketsForPincode,
  collectBasketProductIds,
  collectBasketProducts,
  filterCategoryGroupProducts,
} from "./urgentDeliveryBaskets.mjs";

const SUPABASE_RANGE_PAGE = 1000;

type ProductRow = {
  id: string;
  subcategory_ids?: string[] | null;
};

export interface ResolveUrgentDeliveryOptions {
  isCustomer?: boolean;
  /** When set, also include products from urgent_delivery_pincode_products for this PIN. */
  pincode?: string | null;
}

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

function matchesSubcategoryFilter(
  product: ProductRow,
  subcategoryIds: string[],
): boolean {
  if (subcategoryIds.length === 0) return true;
  const ids = product.subcategory_ids;
  if (!ids || !Array.isArray(ids)) return false;
  return subcategoryIds.some((id) => ids.includes(id));
}

async function fetchActiveProductsByField(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
): Promise<ProductRow[]> {
  if (values.length === 0) return [];

  return fetchAllRowsByRange((from, to) => {
    let q = supabase
      .from("products")
      .select("id, subcategory_ids")
      .eq("status", "active")
      .in(field, values);

    if (isCustomer) {
      q = q.not("admin_price", "is", null);
    }

    return q.order("created_at", { ascending: false }).range(from, to);
  });
}

async function resolvePincodeSpecificProductIds(
  urgentDeliveryId: string,
  pincode: string | null | undefined,
  isCustomer: boolean,
): Promise<string[]> {
  const normalized = normalizePincodeForComparison(pincode);
  if (!normalized) return [];

  const { data: pinRows, error } = await supabase
    .from("urgent_delivery_pincode_products")
    .select("pincode, product_id")
    .eq("urgent_delivery_id", urgentDeliveryId);

  if (error || !pinRows?.length) return [];

  const productIds = Array.from(
    new Set(
      pinRows
        .filter(
          (row) =>
            normalizePincodeForComparison(row.pincode) === normalized &&
            Boolean(row.product_id),
        )
        .map((row) => row.product_id as string),
    ),
  );

  if (productIds.length === 0) return [];

  // PIN-curated SKUs are explicit admin picks — include active products even if
  // admin_price is temporarily unset (UI falls back to merchant price).
  const { data: products } = await supabase
    .from("products")
    .select("id")
    .in("id", productIds)
    .eq("status", "active");

  return (products || []).map((p) => p.id);
}

type BasketGroup = {
  id: string;
  productIds: string[];
  merchantIds: string[];
  categoryIds: string[];
  subcategories: { id: string; category_id: string | null }[];
};

function isMissingBasketsTable(error: unknown): boolean {
  const record = error as { code?: string; message?: string } | null;
  const code = String(record?.code || "");
  const message = String(record?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("urgent_delivery_baskets") ||
    message.includes("schema cache")
  );
}

function selectWith(productSelect: string, extras: string[]): string {
  const have = new Set(
    productSelect
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  );
  return [productSelect.trim(), ...extras.filter((column) => !have.has(column))]
    .filter(Boolean)
    .join(", ");
}

async function loadBasketGroups(
  urgentDeliveryId: string,
  pincode: string | null | undefined,
): Promise<BasketGroup[] | null> {
  const { data, error } = await supabase
    .from("urgent_delivery_baskets")
    .select("id, pincodes, sort_order")
    .eq("urgent_delivery_id", urgentDeliveryId)
    .order("sort_order", { ascending: true });

  if (error) {
    if (isMissingBasketsTable(error)) return null;
    throw error;
  }
  if (!data?.length) return null;

  const matching = basketsForPincode(
    data as { id: string; pincodes?: string[] | null }[],
    pincode,
  ) as { id: string; pincodes?: string[] | null }[];
  if (matching.length === 0) return [];

  const basketIds = matching.map((basket) => basket.id);
  const [productLinks, merchantLinks, categoryLinks, subcategoryLinks] =
    await Promise.all([
      fetchAllRowsByRange<{ basket_id: string; product_id: string }>((from, to) =>
        supabase
          .from("urgent_delivery_products")
          .select("basket_id, product_id")
          .eq("urgent_delivery_id", urgentDeliveryId)
          .in("basket_id", basketIds)
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRowsByRange<{ basket_id: string; merchant_id: string }>((from, to) =>
        supabase
          .from("urgent_delivery_merchants")
          .select("basket_id, merchant_id")
          .eq("urgent_delivery_id", urgentDeliveryId)
          .in("basket_id", basketIds)
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRowsByRange<{ basket_id: string; category_id: string }>((from, to) =>
        supabase
          .from("urgent_delivery_categories")
          .select("basket_id, category_id")
          .eq("urgent_delivery_id", urgentDeliveryId)
          .in("basket_id", basketIds)
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRowsByRange<{ basket_id: string; subcategory_id: string }>((from, to) =>
        supabase
          .from("urgent_delivery_subcategories")
          .select("basket_id, subcategory_id")
          .eq("urgent_delivery_id", urgentDeliveryId)
          .in("basket_id", basketIds)
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

  const subcategoryIds = Array.from(
    new Set(subcategoryLinks.map((row) => row.subcategory_id).filter(Boolean)),
  );
  const categoryBySubcategory = new Map<string, string | null>();
  if (subcategoryIds.length > 0) {
    const { data: subcategoryRows } = await supabase
      .from("subcategories")
      .select("id, category_id")
      .in("id", subcategoryIds);
    (subcategoryRows || []).forEach((row) => {
      categoryBySubcategory.set(row.id, row.category_id ?? null);
    });
  }

  return matching.map((basket) => ({
    id: basket.id,
    productIds: productLinks
      .filter((row) => row.basket_id === basket.id && row.product_id)
      .map((row) => row.product_id),
    merchantIds: merchantLinks
      .filter((row) => row.basket_id === basket.id && row.merchant_id)
      .map((row) => row.merchant_id),
    categoryIds: categoryLinks
      .filter((row) => row.basket_id === basket.id && row.category_id)
      .map((row) => row.category_id),
    subcategories: subcategoryLinks
      .filter((row) => row.basket_id === basket.id && row.subcategory_id)
      .map((row) => ({
        id: row.subcategory_id,
        category_id: categoryBySubcategory.get(row.subcategory_id) ?? null,
      })),
  }));
}

async function fetchGroupedProducts(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
  productSelect: string,
): Promise<
  Array<{
    id: string;
    user_id?: string;
    category_id?: string | null;
    subcategory_ids?: string[] | null;
    admin_price?: number | null;
    status?: string;
  }>
> {
  if (values.length === 0) return [];
  const select = selectWith(productSelect, [
    "id",
    "user_id",
    "category_id",
    "subcategory_ids",
    "admin_price",
    "status",
  ]);
  const rows = await fetchAllRowsByRange((from, to) => {
    let query = supabase
      .from("products")
      .select(select)
      .eq("status", "active")
      .in(field, values);
    if (isCustomer) query = query.not("admin_price", "is", null);
    return query.order("created_at", { ascending: false }).range(from, to);
  });
  return rows as unknown as Array<{
    id: string;
    user_id?: string;
    category_id?: string | null;
    subcategory_ids?: string[] | null;
    admin_price?: number | null;
    status?: string;
  }>;
}

/** null = this plan has no baskets yet, so callers keep the legacy plan-wide catalog. */
async function resolveProductIdsFromBaskets(
  urgentDeliveryId: string,
  pincode: string | null | undefined,
  isCustomer: boolean,
): Promise<string[] | null> {
  const groups = await loadBasketGroups(urgentDeliveryId, pincode);
  if (groups === null) return null;
  if (groups.length === 0) return [];

  const areaIds = Array.from(new Set(groups.flatMap((group) => group.productIds)));
  const merchantIds = Array.from(new Set(groups.flatMap((group) => group.merchantIds)));
  const categoryIds = Array.from(new Set(groups.flatMap((group) => group.categoryIds)));

  const [areaResult, merchantProducts, categoryProducts] = await Promise.all([
    areaIds.length
      ? supabase.from("products").select("id").in("id", areaIds).eq("status", "active")
      : Promise.resolve({ data: [] as { id: string }[] }),
    fetchGroupedProducts("user_id", merchantIds, isCustomer, "id, user_id, category_id, subcategory_ids"),
    fetchGroupedProducts("category_id", categoryIds, isCustomer, "id, user_id, category_id, subcategory_ids"),
  ]);

  const activeArea = new Set((areaResult.data || []).map((row) => row.id));
  const ids = new Set<string>();
  groups.forEach((group) => {
    collectBasketProductIds({
      areaProductIds: group.productIds.filter((id) => activeArea.has(id)),
      merchantProducts: merchantProducts.filter(
        (product) => product.user_id && group.merchantIds.includes(product.user_id),
      ),
      categoryProducts,
      categoryIds: group.categoryIds,
      subcategories: group.subcategories,
    }).forEach((id) => ids.add(id));
  });
  return Array.from(ids);
}

async function fetchProductsFromBaskets<T>(
  urgentDeliveryId: string,
  productSelect: string,
  isCustomer: boolean,
  pincode: string | null | undefined,
): Promise<T[] | null> {
  const groups = await loadBasketGroups(urgentDeliveryId, pincode);
  if (groups === null) return null;
  if (groups.length === 0) return [];

  const areaIds = Array.from(new Set(groups.flatMap((group) => group.productIds)));
  const merchantIds = Array.from(new Set(groups.flatMap((group) => group.merchantIds)));
  const categoryIds = Array.from(new Set(groups.flatMap((group) => group.categoryIds)));

  const [areaResult, merchantProducts, categoryProducts] = await Promise.all([
    areaIds.length
      ? supabase.from("products").select(productSelect).in("id", areaIds).eq("status", "active")
      : Promise.resolve({ data: [] as T[] }),
    fetchGroupedProducts("user_id", merchantIds, isCustomer, productSelect),
    fetchGroupedProducts("category_id", categoryIds, isCustomer, productSelect),
  ]);

  const products: T[] = [];
  const seen = new Set<string>();
  groups.forEach((group) => {
    collectBasketProducts({
      areaProducts: ((areaResult.data || []) as Array<{ id?: string }>).filter(
        (product) => product?.id && group.productIds.includes(product.id),
      ),
      merchantProducts: merchantProducts.filter(
        (product) => product.user_id && group.merchantIds.includes(product.user_id),
      ),
      categoryProducts,
      categoryIds: group.categoryIds,
      subcategories: group.subcategories,
    }).forEach((product) => {
      if (!product?.id || seen.has(product.id)) return;
      seen.add(product.id);
      products.push(product as T);
    });
  });
  return products;
}

/** Resolve all eligible product IDs for an urgent delivery plan. */
async function isUrgentPlanOpenNow(urgentDeliveryId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("urgent_delivery")
    .select("*")
    .eq("id", urgentDeliveryId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return true;
  return isWithinIndiaDailyWindow(
    data.active_start_time,
    data.active_end_time,
  );
}

export async function resolveUrgentDeliveryProductIds(
  urgentDeliveryId: string,
  options: ResolveUrgentDeliveryOptions = {},
): Promise<string[]> {
  if (!(await isUrgentPlanOpenNow(urgentDeliveryId))) return [];
  const { isCustomer = true, pincode } = options;
  const basketIds = await resolveProductIdsFromBaskets(
    urgentDeliveryId,
    pincode,
    isCustomer,
  );
  if (basketIds !== null) {
    const pinIds = await resolvePincodeSpecificProductIds(
      urgentDeliveryId,
      pincode,
      isCustomer,
    );
    return Array.from(new Set([...basketIds, ...pinIds]));
  }

  if (!(await planIncludesCustomerPincode(urgentDeliveryId, pincode))) {
    return [];
  }

  const productMap = new Map<string, ProductRow>();

  const [
    individualResult,
    merchantsResult,
    categoriesResult,
    subcategoriesResult,
  ] = await Promise.all([
    supabase
      .from("urgent_delivery_products")
      .select("product_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
    supabase
      .from("urgent_delivery_merchants")
      .select("merchant_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
    supabase
      .from("urgent_delivery_categories")
      .select("category_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
    supabase
      .from("urgent_delivery_subcategories")
      .select("subcategory_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
  ]);

  const subcategoryIds = (subcategoriesResult.data || []).map(
    (row) => row.subcategory_id,
  );

  const directProductIds = (individualResult.data || [])
    .map((row) => row.product_id)
    .filter(Boolean);

  if (directProductIds.length > 0) {
    // Explicitly curated plan products: keep them if active. Admin already chose
    // these SKUs for urgent; don't drop the whole listing when admin_price is unset.
    const { data: directProducts, error: directError } = await supabase
      .from("products")
      .select("id, subcategory_ids, status, admin_price")
      .in("id", directProductIds)
      .eq("status", "active");

    if (__DEV__ && directError) {
      console.warn("[urgentDeliveryProducts] direct products query failed", directError);
    }
    if (__DEV__) {
      const rows = directProducts || [];
      console.log("[urgentDeliveryProducts] direct product rows", {
        requested: directProductIds.length,
        activeReturned: rows.length,
        missingAdminPrice: rows.filter((p) => p.admin_price == null).length,
      });
    }

    (directProducts || []).forEach((product) => {
      if (isCustomer && product.admin_price == null) {
        // Still include — price UI falls back to merchant price
      }
      productMap.set(product.id, product as ProductRow);
    });
  }

  const merchantIds = (merchantsResult.data || []).map((row) => row.merchant_id);
  const categoryIds = (categoriesResult.data || []).map((row) => row.category_id);

  const [merchantProducts, categoryProducts] = await Promise.all([
    fetchActiveProductsByField("user_id", merchantIds, isCustomer),
    fetchActiveProductsByField("category_id", categoryIds, isCustomer),
  ]);

  [...merchantProducts, ...categoryProducts].forEach((product) => {
    if (product?.id) {
      productMap.set(product.id, product);
    }
  });

  const globalIds = Array.from(productMap.values())
    .filter((product) => matchesSubcategoryFilter(product, subcategoryIds))
    .map((product) => product.id);

  const pinIds = await resolvePincodeSpecificProductIds(
    urgentDeliveryId,
    pincode,
    isCustomer,
  );

  const merged = Array.from(new Set([...globalIds, ...pinIds]));
  if (__DEV__) {
    console.log("[urgentDeliveryProducts] resolve", {
      urgentDeliveryId,
      pincode: pincode ?? null,
      direct: directProductIds.length,
      global: globalIds.length,
      pinSpecific: pinIds.length,
      merged: merged.length,
    });
  }
  return merged;
}

export interface FetchUrgentDeliveryProductsOptions
  extends ResolveUrgentDeliveryOptions {
  productSelect: string;
}

/** Fetch full product rows for an urgent delivery plan (home feed, search, etc.). */
export async function fetchUrgentDeliveryProducts<T = Record<string, unknown>>(
  urgentDeliveryId: string,
  options: FetchUrgentDeliveryProductsOptions,
): Promise<T[]> {
  const { productSelect, isCustomer = true, pincode } = options;
  if (!(await isUrgentPlanOpenNow(urgentDeliveryId))) return [];
  const basketProducts = await fetchProductsFromBaskets<T>(
    urgentDeliveryId,
    productSelect,
    isCustomer,
    pincode,
  );
  if (basketProducts !== null) {
    const seen = new Set(
      basketProducts
        .map((product) => (product as { id?: string }).id)
        .filter((id): id is string => Boolean(id)),
    );
    const pinProductIds = await resolvePincodeSpecificProductIds(
      urgentDeliveryId,
      pincode,
      isCustomer,
    );
    const missingIds = pinProductIds.filter((id) => !seen.has(id));
    if (missingIds.length > 0) {
      const { data: pinProducts } = await supabase
        .from("products")
        .select(productSelect)
        .in("id", missingIds)
        .eq("status", "active");
      (pinProducts || []).forEach((product) => {
        const row = product as unknown as T & { id?: string };
        if (!row?.id || seen.has(row.id)) return;
        seen.add(row.id);
        basketProducts.push(row);
      });
    }
    return basketProducts;
  }

  if (!(await planIncludesCustomerPincode(urgentDeliveryId, pincode))) {
    return [];
  }

  const allProducts: T[] = [];
  const productIds = new Set<string>();
  const subcategoryIds = await supabase
    .from("urgent_delivery_subcategories")
    .select("subcategory_id")
    .eq("urgent_delivery_id", urgentDeliveryId)
    .then((res) => (res.data || []).map((row) => row.subcategory_id));
  const hasSubcategoryFilter = subcategoryIds.length > 0;

  const individualProductsData = await fetchAllRowsByRange((from, to) =>
    supabase
      .from("urgent_delivery_products")
      .select(`products!inner(${productSelect})`)
      .eq("urgent_delivery_id", urgentDeliveryId)
      .order("id", { ascending: true })
      .range(from, to),
  );

  individualProductsData.forEach((item: any) => {
    const product = item.products;
    if (!product || product.status !== "active" || productIds.has(product.id)) {
      return;
    }
    // Curated plan products: do not require admin_price
    if (
      hasSubcategoryFilter &&
      !matchesSubcategoryFilter(product, subcategoryIds)
    ) {
      return;
    }
    productIds.add(product.id);
    allProducts.push(product as T);
  });

  const [merchantsResult, categoriesResult] = await Promise.all([
    supabase
      .from("urgent_delivery_merchants")
      .select("merchant_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
    supabase
      .from("urgent_delivery_categories")
      .select("category_id")
      .eq("urgent_delivery_id", urgentDeliveryId),
  ]);

  const merchantIds = (merchantsResult.data || []).map((row) => row.merchant_id);
  const categoryIds = (categoriesResult.data || []).map((row) => row.category_id);

  const appendProducts = (products: any[]) => {
    products.forEach((product) => {
      if (!product?.id || product.status !== "active" || productIds.has(product.id)) {
        return;
      }
      if (isCustomer && product.admin_price == null) return;
      if (
        hasSubcategoryFilter &&
        !matchesSubcategoryFilter(product, subcategoryIds)
      ) {
        return;
      }
      productIds.add(product.id);
      allProducts.push(product as T);
    });
  };

  if (merchantIds.length > 0) {
    const merchantProducts = await fetchAllRowsByRange((from, to) => {
      let q = supabase
        .from("products")
        .select(productSelect)
        .eq("status", "active")
        .in("user_id", merchantIds);
      if (isCustomer) q = q.not("admin_price", "is", null);
      return q.order("created_at", { ascending: false }).range(from, to);
    });
    appendProducts(merchantProducts);
  }

  if (categoryIds.length > 0) {
    const categoryProducts = await fetchAllRowsByRange((from, to) => {
      let q = supabase
        .from("products")
        .select(productSelect)
        .eq("status", "active")
        .in("category_id", categoryIds);
      if (isCustomer) q = q.not("admin_price", "is", null);
      return q.order("created_at", { ascending: false }).range(from, to);
    });
    appendProducts(categoryProducts);
  }

  // PIN-specific SKUs (not subject to plan subcategory filter)
  const pinProductIds = await resolvePincodeSpecificProductIds(
    urgentDeliveryId,
    pincode,
    isCustomer,
  );
  if (pinProductIds.length > 0) {
    const missingIds = pinProductIds.filter((id) => !productIds.has(id));
    if (missingIds.length > 0) {
      const { data: pinProducts } = await supabase
        .from("products")
        .select(productSelect)
        .in("id", missingIds)
        .eq("status", "active");
      (pinProducts || []).forEach((product: any) => {
        if (!product?.id || productIds.has(product.id)) return;
        productIds.add(product.id);
        allProducts.push(product as T);
      });
    }
  }

  return allProducts;
}

const LISTING_CACHE_TTL_MS = 5 * 60 * 1000;

type ListingProductRef = {
  id: string;
  category_id?: string | null;
  subcategory_ids?: string[] | null;
};

type UrgentListingSource = {
  key: string;
  fetchedAt: number;
  /** Curated product ids in display order. Active filtering happens per page. */
  areaIds: string[];
  merchantIds: string[];
  categoryIds: string[];
  subcategories: { id: string; category_id: string | null }[];
  /** Legacy plans filter every source by these subcategory ids. */
  areaSubcategoryIds: string[];
  pinIds: string[];
  merchantCount: number;
  categoryCount: number;
  /** Active curated ids from the first chunk, ready for page 1. */
  firstActiveAreaIds: string[];
  countsPromise: Promise<void> | null;
};

const listingCache = new Map<string, UrgentListingSource>();
const renderedPageCache = new Map<
  string,
  { fetchedAt: number; page: UrgentListingPage }
>();

export function clearUrgentListingCache() {
  listingCache.clear();
  renderedPageCache.clear();
}

function listingCacheKey(
  urgentDeliveryId: string,
  isCustomer: boolean,
  pincode: string | null | undefined,
) {
  const pin = normalizePincodeForComparison(pincode) || "none";
  return `${urgentDeliveryId}:${isCustomer ? "c" : "a"}:${pin}`;
}

async function countProductsByField(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
): Promise<number> {
  if (values.length === 0) return 0;
  let query = supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("status", "active")
    .in(field, values);
  if (isCustomer) query = query.not("admin_price", "is", null);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

async function fetchProductRefPage(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
  from: number,
  to: number,
): Promise<ListingProductRef[]> {
  if (values.length === 0 || from > to) return [];
  let query = supabase
    .from("products")
    .select("id, category_id, subcategory_ids")
    .eq("status", "active")
    .in(field, values);
  if (isCustomer) query = query.not("admin_price", "is", null);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return (data || []) as ListingProductRef[];
}

async function filterActiveOrderedIds(
  ids: string[],
  subcategoryIds: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("products")
    .select("id, subcategory_ids")
    .in("id", ids)
    .eq("status", "active");
  if (error) throw error;
  const byId = new Map(
    (data || []).map((row) => [row.id as string, row.subcategory_ids as string[] | null]),
  );
  return ids.filter((id) => {
    if (!byId.has(id)) return false;
    if (subcategoryIds.length === 0) return true;
    return matchesSubcategoryFilter(
      { id, subcategory_ids: byId.get(id) },
      subcategoryIds,
    );
  });
}

async function loadLegacyBasketGroup(
  urgentDeliveryId: string,
): Promise<BasketGroup | null> {
  const [productRows, merchantRows, categoryRows, subcategoryRows] =
    await Promise.all([
      fetchAllRowsByRange<{ product_id: string }>((from, to) =>
        supabase
          .from("urgent_delivery_products")
          .select("product_id")
          .eq("urgent_delivery_id", urgentDeliveryId)
          .order("id", { ascending: true })
          .range(from, to),
      ),
      supabase
        .from("urgent_delivery_merchants")
        .select("merchant_id")
        .eq("urgent_delivery_id", urgentDeliveryId),
      supabase
        .from("urgent_delivery_categories")
        .select("category_id")
        .eq("urgent_delivery_id", urgentDeliveryId),
      supabase
        .from("urgent_delivery_subcategories")
        .select("subcategory_id")
        .eq("urgent_delivery_id", urgentDeliveryId),
    ]);

  const subcategoryIds = (subcategoryRows.data || [])
    .map((row) => row.subcategory_id)
    .filter(Boolean);
  const categoryBySubcategory = new Map<string, string | null>();
  if (subcategoryIds.length > 0) {
    const { data: subcategoryMeta } = await supabase
      .from("subcategories")
      .select("id, category_id")
      .in("id", subcategoryIds);
    (subcategoryMeta || []).forEach((row) => {
      categoryBySubcategory.set(row.id, row.category_id ?? null);
    });
  }

  const group: BasketGroup = {
    id: "legacy",
    productIds: productRows.map((row) => row.product_id).filter(Boolean),
    merchantIds: (merchantRows.data || [])
      .map((row) => row.merchant_id)
      .filter(Boolean),
    categoryIds: (categoryRows.data || [])
      .map((row) => row.category_id)
      .filter(Boolean),
    subcategories: subcategoryIds.map((id) => ({
      id,
      category_id: categoryBySubcategory.get(id) ?? null,
    })),
  };

  if (
    group.productIds.length === 0 &&
    group.merchantIds.length === 0 &&
    group.categoryIds.length === 0 &&
    group.subcategories.length === 0
  ) {
    return null;
  }
  return group;
}

async function loadUrgentListingSource(
  urgentDeliveryId: string,
  isCustomer: boolean,
  pincode: string | null | undefined,
): Promise<UrgentListingSource | null> {
  const key = listingCacheKey(urgentDeliveryId, isCustomer, pincode);
  const cached = listingCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < LISTING_CACHE_TTL_MS) {
    return cached;
  }

  const { data: urgentRow, error: urgentError } = await supabase
    .from("urgent_delivery")
    .select("*")
    .eq("id", urgentDeliveryId)
    .maybeSingle();
  if (urgentError) throw urgentError;
  if (!urgentRow) return null;
  if (
    !isWithinIndiaDailyWindow(
      urgentRow.active_start_time,
      urgentRow.active_end_time,
    )
  ) {
    const closedSource: UrgentListingSource = {
      key,
      fetchedAt: Date.now(),
      areaIds: [],
      merchantIds: [],
      categoryIds: [],
      subcategories: [],
      areaSubcategoryIds: [],
      pinIds: [],
      merchantCount: 0,
      categoryCount: 0,
      firstActiveAreaIds: [],
      countsPromise: null,
    };
    listingCache.set(key, closedSource);
    return closedSource;
  }

  const basketGroups = await loadBasketGroups(urgentDeliveryId, pincode);
  let groups: BasketGroup[] = [];
  let areaSubcategoryIds: string[] = [];

  if (basketGroups === null) {
    const allowed = await planIncludesCustomerPincode(
      urgentDeliveryId,
      pincode,
    );
    if (allowed) {
      const legacy = await loadLegacyBasketGroup(urgentDeliveryId);
      groups = legacy ? [legacy] : [];
      areaSubcategoryIds = legacy
        ? legacy.subcategories.map((row) => row.id)
        : [];
    }
  } else {
    groups = basketGroups;
  }

  const areaIds: string[] = [];
  const seenArea = new Set<string>();
  const merchantIds: string[] = [];
  const seenMerchants = new Set<string>();
  const categoryIds: string[] = [];
  const seenCategories = new Set<string>();
  const subcategories: { id: string; category_id: string | null }[] = [];
  const seenSubcategories = new Set<string>();

  groups.forEach((group) => {
    group.productIds.forEach((id) => {
      if (!id || seenArea.has(id)) return;
      seenArea.add(id);
      areaIds.push(id);
    });
    group.merchantIds.forEach((id) => {
      if (!id || seenMerchants.has(id)) return;
      seenMerchants.add(id);
      merchantIds.push(id);
    });
    group.categoryIds.forEach((id) => {
      if (!id || seenCategories.has(id)) return;
      seenCategories.add(id);
      categoryIds.push(id);
    });
    group.subcategories.forEach((row) => {
      if (!row.id || seenSubcategories.has(row.id)) return;
      seenSubcategories.add(row.id);
      subcategories.push(row);
    });
  });

  const firstActiveAreaIds = await filterActiveOrderedIds(
    areaIds.slice(0, 40),
    areaSubcategoryIds,
  );

  const source: UrgentListingSource = {
    key,
    fetchedAt: Date.now(),
    areaIds,
    merchantIds,
    categoryIds,
    subcategories,
    areaSubcategoryIds,
    pinIds: [],
    merchantCount: 0,
    categoryCount: 0,
    firstActiveAreaIds,
    countsPromise: null,
  };
  source.countsPromise = Promise.all([
    countProductsByField("user_id", merchantIds, isCustomer),
    countProductsByField("category_id", categoryIds, isCustomer),
    resolvePincodeSpecificProductIds(urgentDeliveryId, pincode, isCustomer),
  ])
    .then(([merchantCount, categoryCount, pinIds]) => {
      source.merchantCount = merchantCount;
      source.categoryCount = categoryCount;
      source.pinIds = pinIds;
      source.countsPromise = null;
    })
    .catch((error) => {
      source.countsPromise = null;
      throw error;
    });
  listingCache.set(key, source);
  return source;
}

async function ensureListingCounts(source: UrgentListingSource) {
  if (source.countsPromise) await source.countsPromise;
}

async function takeAreaPage(
  source: UrgentListingSource,
  offset: number,
  limit: number,
): Promise<string[]> {
  if (source.areaIds.length === 0 || offset >= source.areaIds.length) return [];
  const page: string[] = [];
  let activeIndex = 0;
  const chunkSize = 40;
  if (offset === 0) {
    for (const id of source.firstActiveAreaIds) {
      if (page.length >= limit) return page;
      page.push(id);
      activeIndex += 1;
    }
    if (page.length >= limit || source.areaIds.length <= chunkSize) return page;
  }
  for (
    let index = offset === 0 ? chunkSize : 0;
    index < source.areaIds.length && page.length < limit;
    index += chunkSize
  ) {
    const active = await filterActiveOrderedIds(
      source.areaIds.slice(index, index + chunkSize),
      source.areaSubcategoryIds,
    );
    for (const id of active) {
      if (activeIndex >= offset && page.length < limit) page.push(id);
      activeIndex += 1;
      if (page.length >= limit) break;
    }
    if (activeIndex >= offset + limit) break;
  }
  return page;
}

function matchesListingSubcategories(
  product: ListingProductRef,
  subcategoryIds: string[],
): boolean {
  if (subcategoryIds.length === 0) return true;
  return matchesSubcategoryFilter(product, subcategoryIds);
}

async function takeFieldPage(
  field: "user_id" | "category_id",
  values: string[],
  isCustomer: boolean,
  skip: number,
  limit: number,
  blocked: Set<string>,
  subcategoryIds: string[],
  categoryIds: string[],
  subcategories: { id: string; category_id: string | null }[],
): Promise<string[]> {
  if (values.length === 0 || limit <= 0) return [];
  const page: string[] = [];
  let from = Math.max(0, skip);
  const windowSize = Math.max(limit * 2, 30);
  for (let attempt = 0; attempt < 4 && page.length < limit; attempt += 1) {
    const rows = await fetchProductRefPage(
      field,
      values,
      isCustomer,
      from,
      from + windowSize - 1,
    );
    const eligible =
      field === "category_id"
        ? filterCategoryGroupProducts(rows, categoryIds, subcategories)
        : rows.filter((row) => matchesListingSubcategories(row, subcategoryIds));
    for (const row of eligible) {
      if (!row.id || blocked.has(row.id)) continue;
      blocked.add(row.id);
      page.push(row.id);
      if (page.length >= limit) break;
    }
    if (rows.length < windowSize) break;
    from += rows.length;
  }
  return page;
}

type UrgentListingPage = {
  ids: string[];
  rows?: Record<string, unknown>[];
  totalCount: number;
  hasMore: boolean;
  /** Pin code is not on this plan, so do not fall through to the full catalog. */
  closed?: boolean;
};

function emptyClosedPage(productSelect?: string): UrgentListingPage {
  return {
    ids: [],
    rows: productSelect ? [] : undefined,
    totalCount: 0,
    hasMore: false,
    closed: true,
  };
}

async function planIncludesCustomerPincode(
  urgentDeliveryId: string,
  pincode: string | null | undefined,
) {
  const { data, error } = await supabase
    .from("urgent_delivery")
    .select("pincodes")
    .eq("id", urgentDeliveryId)
    .maybeSingle();
  if (error) throw error;
  const pins = Array.isArray(data?.pincodes) ? data.pincodes : [];
  return pincodeMatchesList(pincode, pins);
}

function renderedPageKey(options: {
  urgentDeliveryId: string;
  isCustomer: boolean;
  pincode?: string | null;
  offset: number;
  limit: number;
  productSelect?: string;
}) {
  return `${listingCacheKey(options.urgentDeliveryId, options.isCustomer, options.pincode)}:${options.offset}:${options.limit}:${options.productSelect ? "r" : "i"}`;
}

function productFromLink(link: { products?: unknown }): Record<string, unknown> | null {
  const product = link.products as Record<string, unknown> | null | undefined;
  if (!product || typeof product.id !== "string") return null;
  if (product.status && product.status !== "active") return null;
  return product;
}

/**
 * One round trip for the visible page of curated urgent products.
 * Avoids scanning every merchant and category catalog before the screen paints.
 */
async function loadCuratedUrgentPage(options: {
  urgentDeliveryId: string;
  pincode?: string | null;
  offset: number;
  limit: number;
  productSelect?: string;
}): Promise<UrgentListingPage | null | undefined> {
  const { urgentDeliveryId, pincode, offset, limit, productSelect } = options;
  const [planResult, basketResult] = await Promise.all([
    supabase
      .from("urgent_delivery")
      .select("*")
      .eq("id", urgentDeliveryId)
      .maybeSingle(),
    supabase
      .from("urgent_delivery_baskets")
      .select("id, pincodes, sort_order")
      .eq("urgent_delivery_id", urgentDeliveryId)
      .order("sort_order", { ascending: true }),
  ]);

  if (planResult.error) throw planResult.error;
  if (!planResult.data) return null;
  if (
    !isWithinIndiaDailyWindow(
      planResult.data.active_start_time,
      planResult.data.active_end_time,
    )
  ) {
    return emptyClosedPage(productSelect);
  }

  const basketsMissing =
    basketResult.error && isMissingBasketsTable(basketResult.error);
  if (basketResult.error && !basketsMissing) throw basketResult.error;

  const basketRows = basketsMissing ? [] : basketResult.data || [];
  let basketIds: string[] | null = null;
  if (basketRows.length > 0) {
    const matching = basketsForPincode(
      basketRows as { id: string; pincodes?: string[] | null }[],
      pincode,
    );
    if (matching.length === 0) return emptyClosedPage(productSelect);
    basketIds = matching.map((basket: { id: string }) => basket.id);
  } else {
    const pins = Array.isArray(planResult.data.pincodes)
      ? planResult.data.pincodes
      : [];
    if (!pincodeMatchesList(pincode, pins)) return emptyClosedPage(productSelect);
  }

  const select = productSelect
    ? `product_id, products!inner(${productSelect})`
    : "product_id";
  let productQuery = supabase
    .from("urgent_delivery_products")
    .select(select)
    .eq("urgent_delivery_id", urgentDeliveryId);
  let countQuery = supabase
    .from("urgent_delivery_products")
    .select("product_id", { count: "exact", head: true })
    .eq("urgent_delivery_id", urgentDeliveryId);
  if (basketIds) {
    productQuery = productQuery.in("basket_id", basketIds);
    countQuery = countQuery.in("basket_id", basketIds);
  }
  productQuery = productQuery
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  const [productResult, countResult] = await Promise.all([
    productQuery,
    countQuery,
  ]);
  if (productResult.error) throw productResult.error;
  if (countResult.error) throw countResult.error;

  const ids: string[] = [];
  const rows: Record<string, unknown>[] = [];
  (productResult.data || []).forEach((link) => {
    if (productSelect) {
      const product = productFromLink(link as { products?: unknown });
      if (!product) return;
      ids.push(product.id as string);
      rows.push(product);
      return;
    }
    const id = (link as { product_id?: string }).product_id;
    if (id) ids.push(id);
  });

  const totalCount = countResult.count ?? ids.length;
  return {
    ids,
    rows: productSelect ? rows : undefined,
    totalCount,
    hasMore: offset + limit < totalCount,
  };
}

/**
 * First screen of an urgent plan.
 * Returns null when the id is not an urgent delivery plan.
 * Reads curated products first and only asks the database for the merchant
 * or category rows needed to fill this page.
 */
const inflightPages = new Map<string, Promise<UrgentListingPage | null>>();

async function resolveUrgentDeliveryListingPageBody(options: {
  urgentDeliveryId: string;
  isCustomer: boolean;
  pincode?: string | null;
  offset: number;
  limit: number;
  productSelect?: string;
}): Promise<UrgentListingPage | null> {
  const pageKey = renderedPageKey(options);
  const cachedPage = renderedPageCache.get(pageKey);
  if (
    cachedPage &&
    Date.now() - cachedPage.fetchedAt < LISTING_CACHE_TTL_MS
  ) {
    return cachedPage.page;
  }

  const curated = await loadCuratedUrgentPage(options);
  if (curated === null) return null;
  if (curated && (curated.closed || curated.ids.length > 0)) {
    renderedPageCache.set(pageKey, { fetchedAt: Date.now(), page: curated });
    return curated;
  }

  const { urgentDeliveryId, isCustomer, pincode, offset, limit } = options;
  const source = await loadUrgentListingSource(
    urgentDeliveryId,
    isCustomer,
    pincode,
  );
  if (!source) return null;

  const areaIds = await takeAreaPage(source, offset, limit);
  const curatedFillsPage = areaIds.length >= limit;
  if (!curatedFillsPage) await ensureListingCounts(source);

  const ids = [...areaIds];
  const blocked = new Set<string>(source.areaIds);

  const merchantSkip = Math.max(0, offset - source.areaIds.length);
  const merchantNeed = Math.max(0, limit - ids.length);
  if (merchantNeed > 0) {
    const merchantIds = await takeFieldPage(
      "user_id",
      source.merchantIds,
      isCustomer,
      merchantSkip,
      merchantNeed,
      blocked,
      source.areaSubcategoryIds,
      source.categoryIds,
      source.subcategories,
    );
    ids.push(...merchantIds);
  }

  const categorySkip = Math.max(
    0,
    offset - source.areaIds.length - source.merchantCount,
  );
  const categoryNeed = Math.max(0, limit - ids.length);
  if (categoryNeed > 0) {
    const categoryPageIds = await takeFieldPage(
      "category_id",
      source.categoryIds,
      isCustomer,
      categorySkip,
      categoryNeed,
      blocked,
      source.areaSubcategoryIds,
      source.categoryIds,
      source.subcategories,
    );
    ids.push(...categoryPageIds);
  }

  const coveredBeforePins =
    source.areaIds.length + source.merchantCount + source.categoryCount;
  const pinSkip = Math.max(0, offset - coveredBeforePins);
  const pinNeed = Math.max(0, limit - ids.length);
  if (pinNeed > 0) {
    let skipped = 0;
    for (const id of source.pinIds) {
      if (blocked.has(id)) continue;
      if (skipped < pinSkip) {
        skipped += 1;
        continue;
      }
      ids.push(id);
      if (ids.length >= limit) break;
    }
  }

  if (curatedFillsPage) {
    void ensureListingCounts(source).catch(() => undefined);
  }

  const pinExtra = source.pinIds.filter((id) => !blocked.has(id)).length;
  const countsReady = source.countsPromise == null;
  const totalCount = countsReady
    ? source.areaIds.length +
      source.merchantCount +
      source.categoryCount +
      pinExtra
    : Math.max(source.areaIds.length, offset + ids.length);
  const hasMore = countsReady ? offset + limit < totalCount : true;
  const page = { ids, totalCount, hasMore };
  renderedPageCache.set(pageKey, { fetchedAt: Date.now(), page });
  return page;
}

export function resolveUrgentDeliveryListingPage(options: {
  urgentDeliveryId: string;
  isCustomer: boolean;
  pincode?: string | null;
  offset: number;
  limit: number;
  productSelect?: string;
}): Promise<UrgentListingPage | null> {
  const pageKey = renderedPageKey(options);
  const cachedPage = renderedPageCache.get(pageKey);
  if (
    cachedPage &&
    Date.now() - cachedPage.fetchedAt < LISTING_CACHE_TTL_MS
  ) {
    return Promise.resolve(cachedPage.page);
  }
  const pending = inflightPages.get(pageKey);
  if (pending) return pending;
  const loading = resolveUrgentDeliveryListingPageBody(options).finally(() => {
    inflightPages.delete(pageKey);
  });
  inflightPages.set(pageKey, loading);
  return loading;
}

/** Warm the first urgent page while the home screen is still visible. */
export function prefetchUrgentDeliveryListing(options: {
  urgentDeliveryId: string;
  isCustomer: boolean;
  pincode?: string | null;
  productSelect: string;
}) {
  void resolveUrgentDeliveryListingPage({
    ...options,
    offset: 0,
    limit: 15,
  }).catch(() => undefined);
}
