import { isWithinIndiaDailyWindow } from "./indiaActiveHours.ts";
import { basketsForPincode, collectBasketProducts } from "./urgentDeliveryBaskets.ts";

type SupabaseClient = {
  from: (table: string) => any;
};

type ProductRow = {
  id: string;
  subcategory_ids?: string[] | null;
  status?: string;
  admin_price?: number | null;
};

function normalizePincode(value: string | null | undefined): string {
  return String(value ?? "").replace(/\D/g, "").trim();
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

function isMissingBasketsTable(error: { code?: string; message?: string } | null): boolean {
  const code = String(error?.code || "");
  const message = String(error?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("urgent_delivery_baskets") ||
    message.includes("schema cache")
  );
}

function selectWith(productSelect: string, extras: string[]): string {
  const have = new Set(
    productSelect.split(",").map((part) => part.trim()).filter(Boolean),
  );
  return [productSelect.trim(), ...extras.filter((column) => !have.has(column))]
    .filter(Boolean)
    .join(", ");
}

async function fetchProductsFromBaskets(
  supabase: SupabaseClient,
  urgentDeliveryId: string,
  productSelect: string,
  pincode?: string | null,
): Promise<any[] | null> {
  const { data, error } = await supabase
    .from("urgent_delivery_baskets")
    .select("id, pincodes, sort_order")
    .eq("urgent_delivery_id", urgentDeliveryId)
    .order("sort_order", { ascending: true });

  if (error) {
    if (isMissingBasketsTable(error)) return null;
    throw error;
  }
  const basketRows = (data || []) as Array<{
    id: string;
    pincodes?: string[] | null;
  }>;
  if (!basketRows.length) return null;

  const matching = basketsForPincode(basketRows, pincode);
  if (matching.length === 0) return [];

  const basketIds = matching.map((basket: { id: string }) => basket.id);
  const [productLinks, merchantLinks, categoryLinks, subcategoryLinks] = await Promise.all([
    supabase
      .from("urgent_delivery_products")
      .select("basket_id, product_id")
      .eq("urgent_delivery_id", urgentDeliveryId)
      .in("basket_id", basketIds),
    supabase
      .from("urgent_delivery_merchants")
      .select("basket_id, merchant_id")
      .eq("urgent_delivery_id", urgentDeliveryId)
      .in("basket_id", basketIds),
    supabase
      .from("urgent_delivery_categories")
      .select("basket_id, category_id")
      .eq("urgent_delivery_id", urgentDeliveryId)
      .in("basket_id", basketIds),
    supabase
      .from("urgent_delivery_subcategories")
      .select("basket_id, subcategory_id")
      .eq("urgent_delivery_id", urgentDeliveryId)
      .in("basket_id", basketIds),
  ]);

  const groups = matching.map((basket: { id: string }) => ({
    id: basket.id,
    productIds: (productLinks.data || [])
      .filter((row: { basket_id?: string; product_id?: string }) => row.basket_id === basket.id && row.product_id)
      .map((row: { product_id: string }) => row.product_id),
    merchantIds: (merchantLinks.data || [])
      .filter((row: { basket_id?: string; merchant_id?: string }) => row.basket_id === basket.id && row.merchant_id)
      .map((row: { merchant_id: string }) => row.merchant_id),
    categoryIds: (categoryLinks.data || [])
      .filter((row: { basket_id?: string; category_id?: string }) => row.basket_id === basket.id && row.category_id)
      .map((row: { category_id: string }) => row.category_id),
    subcategoryIds: (subcategoryLinks.data || [])
      .filter((row: { basket_id?: string; subcategory_id?: string }) => row.basket_id === basket.id && row.subcategory_id)
      .map((row: { subcategory_id: string }) => row.subcategory_id),
  }));

  const subcategoryIds = Array.from(
    new Set(groups.flatMap((group: { subcategoryIds: string[] }) => group.subcategoryIds)),
  );
  const categoryBySubcategory = new Map<string, string | null>();
  if (subcategoryIds.length > 0) {
    const { data: subcategoryRows } = await supabase
      .from("subcategories")
      .select("id, category_id")
      .in("id", subcategoryIds);
    (subcategoryRows || []).forEach((row: { id: string; category_id?: string | null }) => {
      categoryBySubcategory.set(row.id, row.category_id ?? null);
    });
  }

  const areaIds = Array.from(new Set(groups.flatMap((group: { productIds: string[] }) => group.productIds)));
  const merchantIds = Array.from(new Set(groups.flatMap((group: { merchantIds: string[] }) => group.merchantIds)));
  const categoryIds = Array.from(new Set(groups.flatMap((group: { categoryIds: string[] }) => group.categoryIds)));
  const groupedSelect = selectWith(productSelect, [
    "id",
    "user_id",
    "category_id",
    "subcategory_ids",
    "admin_price",
    "status",
  ]);

  const [areaResult, merchantResult, categoryResult] = await Promise.all([
    areaIds.length
      ? supabase.from("products").select(productSelect).in("id", areaIds).eq("status", "active").not("admin_price", "is", null)
      : Promise.resolve({ data: [] }),
    merchantIds.length
      ? supabase.from("products").select(groupedSelect).eq("status", "active").not("admin_price", "is", null).in("user_id", merchantIds)
      : Promise.resolve({ data: [] }),
    categoryIds.length
      ? supabase.from("products").select(groupedSelect).eq("status", "active").not("admin_price", "is", null).in("category_id", categoryIds)
      : Promise.resolve({ data: [] }),
  ]);

  const products: any[] = [];
  const seen = new Set<string>();
  groups.forEach((group: {
    productIds: string[];
    merchantIds: string[];
    categoryIds: string[];
    subcategoryIds: string[];
  }) => {
    collectBasketProducts({
      areaProducts: (areaResult.data || []).filter((product: { id?: string }) =>
        product?.id && group.productIds.includes(product.id),
      ),
      merchantProducts: (merchantResult.data || []).filter(
        (product: { user_id?: string }) => product?.user_id && group.merchantIds.includes(product.user_id),
      ),
      categoryProducts: categoryResult.data || [],
      categoryIds: group.categoryIds,
      subcategories: group.subcategoryIds.map((id: string) => ({
        id,
        category_id: categoryBySubcategory.get(id) ?? null,
      })),
    }).forEach((product: { id?: string }) => {
      if (!product?.id || seen.has(product.id)) return;
      seen.add(product.id);
      products.push(product);
    });
  });
  return products;
}

export async function fetchUrgentDeliveryProductsForEdge(
  supabase: SupabaseClient,
  urgentDeliveryId: string,
  productSelect: string,
  pincode?: string | null,
): Promise<any[]> {
  const { data: plan } = await supabase
    .from("urgent_delivery")
    .select("*")
    .eq("id", urgentDeliveryId)
    .maybeSingle();
  if (
    plan &&
    !isWithinIndiaDailyWindow(plan.active_start_time, plan.active_end_time)
  ) {
    return [];
  }
  const basketProducts = await fetchProductsFromBaskets(
    supabase,
    urgentDeliveryId,
    productSelect,
    pincode,
  );
  if (basketProducts !== null) {
    const seen = new Set<string>();
    basketProducts.forEach((product: { id?: string }) => {
      if (product?.id) seen.add(product.id);
    });
    const normalizedPin = normalizePincode(pincode);
    if (normalizedPin) {
      const { data: pinRows } = await supabase
        .from("urgent_delivery_pincode_products")
        .select("pincode, product_id")
        .eq("urgent_delivery_id", urgentDeliveryId);
      const pinRowsTyped = (pinRows || []) as Array<{
        pincode?: string;
        product_id?: string;
      }>;
      const pinProductIds = pinRowsTyped
        .filter(
          (row) =>
            normalizePincode(row.pincode) === normalizedPin && Boolean(row.product_id),
        )
        .map((row) => row.product_id)
        .filter((id): id is string => Boolean(id) && !seen.has(id));
      if (pinProductIds.length > 0) {
        const { data: pinProducts } = await supabase
          .from("products")
          .select(productSelect)
          .in("id", pinProductIds)
          .eq("status", "active")
          .not("admin_price", "is", null);
        (pinProducts || []).forEach((product: { id?: string }) => {
          if (!product?.id || seen.has(product.id)) return;
          seen.add(product.id);
          basketProducts.push(product);
        });
      }
    }
    return basketProducts;
  }

  const { data: planRow } = await supabase
    .from("urgent_delivery")
    .select("pincodes")
    .eq("id", urgentDeliveryId)
    .maybeSingle();
  const planPins = Array.isArray(planRow?.pincodes) ? planRow.pincodes : [];
  const customerPin = normalizePincode(pincode);
  const pinIsListed =
    Boolean(customerPin) &&
    planPins.some(
      (code: string) => normalizePincode(code) === customerPin,
    );
  if (!pinIsListed) return [];

  const allProducts: any[] = [];
  const productIds = new Set<string>();

  const { data: subcategoryRows } = await supabase
    .from("urgent_delivery_subcategories")
    .select("subcategory_id")
    .eq("urgent_delivery_id", urgentDeliveryId);

  const subcategoryIds = (subcategoryRows || []).map(
    (row: { subcategory_id: string }) => row.subcategory_id,
  );
  const hasSubcategoryFilter = subcategoryIds.length > 0;

  const appendProduct = (product: any, applySubcategoryFilter = true) => {
    if (!product?.id || product.status !== "active" || productIds.has(product.id)) {
      return;
    }
    if (product.admin_price == null) return;
    if (
      applySubcategoryFilter &&
      hasSubcategoryFilter &&
      !matchesSubcategoryFilter(product, subcategoryIds)
    ) {
      return;
    }
    productIds.add(product.id);
    allProducts.push(product);
  };

  const { data: urgentProductsData } = await supabase
    .from("urgent_delivery_products")
    .select(`products!inner(${productSelect})`)
    .eq("urgent_delivery_id", urgentDeliveryId);

  (urgentProductsData || []).forEach((item: any) => {
    appendProduct(item.products);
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

  const merchantIds = (merchantsResult.data || []).map(
    (row: { merchant_id: string }) => row.merchant_id,
  );
  const categoryIds = (categoriesResult.data || []).map(
    (row: { category_id: string }) => row.category_id,
  );

  if (merchantIds.length > 0) {
    const { data: merchantProducts } = await supabase
      .from("products")
      .select(productSelect)
      .eq("status", "active")
      .not("admin_price", "is", null)
      .in("user_id", merchantIds);

    (merchantProducts || []).forEach((product: any) => appendProduct(product));
  }

  if (categoryIds.length > 0) {
    const { data: categoryProducts } = await supabase
      .from("products")
      .select(productSelect)
      .eq("status", "active")
      .not("admin_price", "is", null)
      .in("category_id", categoryIds);

    (categoryProducts || []).forEach((product: any) => appendProduct(product));
  }

  // PIN-specific SKUs (union with all-PIN catalog; skip plan subcategory filter)
  const normalizedPin = normalizePincode(pincode);
  if (normalizedPin) {
    const { data: pinRows } = await supabase
      .from("urgent_delivery_pincode_products")
      .select("pincode, product_id")
      .eq("urgent_delivery_id", urgentDeliveryId);

    const pinProductIds = Array.from(
      new Set(
        (pinRows || [])
          .filter(
            (row: { pincode?: string; product_id?: string }) =>
              normalizePincode(row.pincode) === normalizedPin &&
              Boolean(row.product_id),
          )
          .map((row: { product_id: string }) => row.product_id),
      ),
    ).filter((id: string) => !productIds.has(id));

    if (pinProductIds.length > 0) {
      const { data: pinProducts } = await supabase
        .from("products")
        .select(productSelect)
        .in("id", pinProductIds)
        .eq("status", "active")
        .not("admin_price", "is", null);

      (pinProducts || []).forEach((product: any) =>
        appendProduct(product, false),
      );
    }
  }

  return allProducts;
}
