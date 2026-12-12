/** Keep in sync with src/utils/urgentDeliveryBaskets.mjs */

export function basketsForPincode<T extends { pincodes?: Array<string | null> | null }>(
  baskets: T[] | null | undefined,
  pincode: string | null | undefined,
): T[] {
  const normalized = String(pincode ?? "").replace(/\D/g, "").trim();
  if (!normalized) return [];
  return (baskets || []).filter((basket) =>
    (basket?.pincodes || []).some(
      (code) => String(code ?? "").replace(/\D/g, "").trim() === normalized,
    ),
  );
}

type ProductLike = {
  id?: string;
  category_id?: string | null;
  subcategory_ids?: string[] | null;
};

type SubcategoryLike = { id: string; category_id?: string | null };

function productMatchesSubcategories(product: ProductLike, subcategoryIds: string[]): boolean {
  if (!subcategoryIds.length) return true;
  const ids = product?.subcategory_ids;
  if (!Array.isArray(ids)) return false;
  return subcategoryIds.some((id) => ids.includes(id));
}

export function filterCategoryGroupProducts<T extends ProductLike>(
  products: T[],
  categoryIds: string[],
  subcategories: SubcategoryLike[],
): T[] {
  const subsByCategory: Record<string, string[]> = {};
  for (const subcategory of subcategories || []) {
    const categoryId = subcategory?.category_id;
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

export function collectBasketProducts<T extends ProductLike>(input: {
  areaProducts?: T[];
  merchantProducts?: T[];
  categoryProducts?: T[];
  categoryIds?: string[];
  subcategories?: SubcategoryLike[];
}): T[] {
  const byId = new Map<string, T>();
  const add = (product?: T) => {
    if (!product?.id || byId.has(product.id)) return;
    byId.set(product.id, product);
  };

  (input.areaProducts || []).forEach(add);
  (input.merchantProducts || []).forEach(add);
  filterCategoryGroupProducts(
    input.categoryProducts || [],
    input.categoryIds || [],
    input.subcategories || [],
  ).forEach(add);
  return [...byId.values()];
}
