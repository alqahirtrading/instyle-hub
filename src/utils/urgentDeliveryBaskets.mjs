/** Basket matching for urgent delivery. Keep in sync with supabase/functions/_shared/urgentDeliveryBaskets.ts */

export function normalizePincode(value) {
  return String(value ?? "").replace(/\D/g, "").trim();
}

/** A basket is visible only when the customer's pincode is one of its saved codes. */
export function basketsForPincode(baskets, pincode) {
  const normalized = normalizePincode(pincode);
  if (!normalized) return [];
  return (baskets || []).filter((basket) =>
    (basket?.pincodes || []).some((code) => normalizePincode(code) === normalized),
  );
}

export function productMatchesSubcategories(product, subcategoryIds) {
  if (!subcategoryIds?.length) return true;
  const ids = product?.subcategory_ids;
  if (!Array.isArray(ids)) return false;
  return subcategoryIds.some((id) => ids.includes(id));
}

/** Category selections are a group. A subcategory narrows only its own category. */
export function filterCategoryGroupProducts(products, categoryIds, subcategories) {
  const subsByCategory = {};
  for (const subcategory of subcategories || []) {
    const categoryId = subcategory?.category_id || subcategory?.categoryId;
    if (!categoryId || !subcategory?.id) continue;
    if (!subsByCategory[categoryId]) subsByCategory[categoryId] = [];
    subsByCategory[categoryId].push(subcategory.id);
  }

  const selectedCategories = new Set(categoryIds || []);
  return (products || []).filter((product) => {
    if (!product?.category_id || !selectedCategories.has(product.category_id)) return false;
    const subs = subsByCategory[product.category_id] || [];
    if (subs.length === 0) return true;
    return productMatchesSubcategories(product, subs);
  });
}

export function collectBasketProducts({
  areaProducts,
  merchantProducts,
  categoryProducts,
  categoryIds,
  subcategories,
}) {
  const byId = new Map();
  const add = (product) => {
    if (!product?.id || byId.has(product.id)) return;
    byId.set(product.id, product);
  };

  (areaProducts || []).forEach(add);
  (merchantProducts || []).forEach(add);
  filterCategoryGroupProducts(categoryProducts || [], categoryIds, subcategories).forEach(add);
  return [...byId.values()];
}

export function collectBasketProductIds(input) {
  return collectBasketProducts({
    areaProducts: (input?.areaProductIds || []).map((id) => ({ id })),
    merchantProducts: input?.merchantProducts,
    categoryProducts: input?.categoryProducts,
    categoryIds: input?.categoryIds,
    subcategories: input?.subcategories,
  }).map((product) => product.id);
}
