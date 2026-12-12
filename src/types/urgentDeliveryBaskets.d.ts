declare module "*.mjs" {
  export function basketsForPincode<T extends { pincodes?: Array<string | null> | null }>(
    baskets: T[],
    pincode: string | null | undefined,
  ): T[];

  export function collectBasketProducts<T extends { id?: string }>(input: {
    areaProducts?: T[];
    merchantProducts?: T[];
    categoryProducts?: T[];
    categoryIds?: string[];
    subcategories?: Array<{ id: string; category_id?: string | null }>;
  }): T[];

  export function filterCategoryGroupProducts<
    T extends {
      id?: string;
      category_id?: string | null;
      subcategory_ids?: string[] | null;
    },
  >(
    products: T[],
    categoryIds: string[],
    subcategories: Array<{ id: string; category_id?: string | null }>,
  ): T[];

  export function collectBasketProductIds(input: {
    areaProductIds?: string[];
    merchantProducts?: Array<{ id?: string }>;
    categoryProducts?: Array<{
      id?: string;
      category_id?: string | null;
      subcategory_ids?: string[] | null;
    }>;
    categoryIds?: string[];
    subcategories?: Array<{ id: string; category_id?: string | null }>;
  }): string[];
}
