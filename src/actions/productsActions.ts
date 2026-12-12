import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { RootState } from "../store/store";
import { Product } from "../types/products";
import { normalizeProductImageUrls } from "../utils/productImageUrls";
import { findCategoryIdForHomepageSection } from "../utils/sectionCategory";
import {
  fetchProductRowsByIds,
  resolveHomepageSectionProductIds,
  resolvePromotionSectionProductIds,
} from "../utils/sectionProductIds";
import {
  fetchUrgentDeliveryProducts,
  resolveUrgentDeliveryListingPage,
  resolveUrgentDeliveryProductIds,
} from "../utils/urgentDeliveryProducts";

const PRODUCT_LIST_SELECT = `
  id,
  name,
  description,
  price,
  admin_price,
  cut_price,
  quantity,
  status,
  image_urls,
  category_id,
  categories!inner(id, name),
  sku,
  user_id,
  created_at,
  updated_at,
  subcategory_ids,
  has_variants,
  variants,
  size_chart_image,
  has_sizes,
  sizes,
  has_colors,
  colors,
  has_dimensions,
  dimensions,
  has_weight,
  weight,
  weight_unit,
  has_material,
  has_brand,
  has_model,
  model,
  has_warranty,
  warranty_period,
  warranty_description,
  has_specifications,
  specifications,
  has_care_instructions,
  care_instructions,
  has_ingredients,
  ingredients,
  has_expiry_date,
  expiry_date,
  has_condition,
  average_rating,
  review_count,
  brand,
  material,
  condition
`;

/** Products-table-only select for SearchResults: ProductCard fields + filter dimensions. No joins; only columns from products table. */
export const PRODUCT_LIST_SELECT_SEARCH = `
  id,
  name,
  price,
  admin_price,
  cut_price,
  image_urls,
  status,
  category_id,
  average_rating,
  review_count,
  user_id,
  quantity,
  brand,
  material,
  condition,
  subcategory_ids,
  variants
`;

const isRecoverableNetworkError = (message?: string) => {
  const msg = (message || "").toLowerCase();
  return (
    msg.includes("network request failed") ||
    msg.includes("request timed out") ||
    msg.includes("failed to fetch") ||
    msg.includes("network error")
  );
};

/** PostgREST default max rows per request; page with .range to fetch all. */
const SUPABASE_RANGE_PAGE = 1000;

/**
 * Repeatedly requests rows with .range(from, to) until a batch has fewer than
 * SUPABASE_RANGE_PAGE rows or is empty.
 */
async function fetchAllRowsByRange<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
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

function transformProductFromMinimalSelect(item: any): Product {
  if (!item) {
    return {
      id: "",
      name: "",
      description: "",
      price: 0,
      quantity: 0,
      status: "active",
      image_urls: [],
      category_id: "",
      category_name: "Unknown",
    } as Product;
  }
  return {
    id: item.id,
    name: item.name ?? "",
    description: item.description ?? "",
    price: item.price ?? 0,
    admin_price: item.admin_price,
    cut_price: item.cut_price,
    quantity: item.quantity ?? 0,
    status: item.status ?? "active",
    image_urls: normalizeProductImageUrls(item.image_urls),
    category_id: item.category_id ?? "",
    category_name: "Unknown",
    sku: item.sku,
    user_id: item.user_id,
    created_at: item.created_at,
    updated_at: item.updated_at,
    subcategory_ids: item.subcategory_ids ?? [],
    has_variants: item.has_variants,
    variants: item.variants,
    has_size_chart: item.has_size_chart,
    size_chart_image: item.size_chart_image,
    size_chart_data: item.size_chart_data,
    has_videos: item.has_videos,
    video_urls: item.video_urls,
    has_sizes: item.has_sizes,
    sizes: item.sizes,
    has_colors: item.has_colors,
    colors: item.colors,
    has_dimensions: item.has_dimensions,
    dimensions: item.dimensions,
    has_weight: item.has_weight,
    weight: item.weight,
    weight_unit: item.weight_unit,
    has_material: item.has_material,
    material: item.material,
    has_brand: item.has_brand,
    brand: item.brand,
    has_model: item.has_model,
    model: item.model,
    has_warranty: item.has_warranty,
    warranty_period: item.warranty_period,
    warranty_description: item.warranty_description,
    has_specifications: item.has_specifications,
    specifications: item.specifications,
    has_care_instructions: item.has_care_instructions,
    care_instructions: item.care_instructions,
    has_ingredients: item.has_ingredients,
    ingredients: item.ingredients,
    has_expiry_date: item.has_expiry_date,
    expiry_date: item.expiry_date,
    has_condition: item.has_condition,
    condition: item.condition,
    average_rating:
      item.average_rating != null
        ? parseFloat(String(item.average_rating))
        : undefined,
    review_count:
      item.review_count != null ? parseInt(String(item.review_count), 10) : undefined,
  };
}

const searchProductsAcrossFields = async (
  searchTerm: string,
  isCustomer: boolean,
  limit: number = 500
) => {
  const trimmedSearchTerm = searchTerm.trim();
  if (!trimmedSearchTerm) return [];

  const safeTerm = trimmedSearchTerm.replace(/[%_,.()]/g, " ").trim();
  const pattern = `%${safeTerm}%`;

  let directQuery = supabase
    .from("products")
    .select("id")
    .eq("status", "active")
    .or(
      `name.ilike.${pattern},sku.ilike.${pattern},brand.ilike.${pattern},description.ilike.${pattern}`
    )
    .limit(Math.max(limit, 1));

  if (isCustomer) {
    directQuery = directQuery.not("admin_price", "is", null);
  }

  const [{ data: directMatches, error: directError }, fuzzyResult] =
    await Promise.all([
      directQuery,
      supabase
        .rpc("search_products_fuzzy", {
          p_search_term: trimmedSearchTerm,
          p_limit: Math.max(limit, 1),
          p_is_customer: isCustomer,
        })
        .then((result) => result)
        .catch((error) => ({ data: null, error })),
    ]);

  if (directError) {
    throw directError;
  }

  const fuzzyMatches = fuzzyResult.error ? [] : fuzzyResult.data || [];
  if (fuzzyResult.error) {
    console.warn("Fuzzy product search unavailable:", fuzzyResult.error);
  }

  const rankedIds = [
    ...new Set([
      ...(directMatches || []).map((item: { id: string }) => item.id),
      ...fuzzyMatches.map((item: { product_id?: string }) => item.product_id),
    ]),
  ].filter(Boolean);

  if (rankedIds.length === 0) {
    return [];
  }

  let query = supabase
    .from("products")
    .select(PRODUCT_LIST_SELECT_SEARCH)
    .in("id", rankedIds);

  if (isCustomer) {
    query = query.not("admin_price", "is", null);
  }

  const { data: products, error: productsError } = await query;
  if (productsError) {
    throw productsError;
  }

  const byId = new Map((products || []).map((product: any) => [product.id, product]));
  return rankedIds.map((id: string) => byId.get(id)).filter(Boolean);
};

export const fetchProducts = createAsyncThunk<
  Product[],
  void,
  { rejectValue: string; state: RootState }
>("products/fetchProducts", async (_, { rejectWithValue, getState }) => {
  try {
    const state = getState();
    const userProfile = state.auth.userProfile;
    const isCustomer =
      userProfile?.user_type === "customer" || userProfile?.is_client === true;

    let query = supabase
      .from("products")
      .select(
        `
        *,
        categories!inner(id, name)
      `
      )
      .eq("status", "active");

    // Filter out products without admin_price for customers
    if (isCustomer) {
      query = query.not("admin_price", "is", null);
    }

    const { data, error } = await query.order("created_at", {
      ascending: false,
    });

    if (error) {
      console.error("Error fetching products:", error);
      // Graceful fallback in offline/guest scenarios
      if (typeof error.message === "string" && isRecoverableNetworkError(error.message)) {
        return [] as Product[];
      }
      return rejectWithValue(error.message);
    }

    // Transform the data to match our Product interface
    const transformedProducts: Product[] =
      data?.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        admin_price: item.admin_price,
        cut_price: item.cut_price,
        quantity: item.quantity,
        status: item.status,
        image_urls: normalizeProductImageUrls(item.image_urls),
        category_id: item.category_id,
        category_name: (item.categories as any)?.name || "Unknown",
        user_id: item.user_id,
        created_at: item.created_at,
        updated_at: item.updated_at,
        subcategory_ids: item.subcategory_ids || [],
        has_variants: item.has_variants,
        variants: item.variants,
        size_chart_image: item.size_chart_image,
        has_sizes: item.has_sizes,
        sizes: item.sizes,
        has_colors: item.has_colors,
        colors: item.colors,
        has_dimensions: item.has_dimensions,
        dimensions: item.dimensions,
        has_weight: item.has_weight,
        weight: item.weight,
        weight_unit: item.weight_unit,
        has_material: item.has_material,
        material: item.material,
        has_brand: item.has_brand,
        brand: item.brand,
        has_model: item.has_model,
        model: item.model,
        has_warranty: item.has_warranty,
        warranty_period: item.warranty_period,
        warranty_description: item.warranty_description,
        has_specifications: item.has_specifications,
        specifications: item.specifications,
        has_care_instructions: item.has_care_instructions,
        care_instructions: item.care_instructions,
        has_ingredients: item.has_ingredients,
        ingredients: item.ingredients,
        has_expiry_date: item.has_expiry_date,
        expiry_date: item.expiry_date,
        has_condition: item.has_condition,
        condition: item.condition,
        average_rating:
          item.average_rating !== null && item.average_rating !== undefined
            ? parseFloat(item.average_rating.toString())
            : undefined,
        review_count:
          item.review_count !== null && item.review_count !== undefined
            ? parseInt(item.review_count.toString(), 10)
            : undefined,
      })) || [];

    return transformedProducts;
  } catch (error) {
    console.error("Error fetching products:", error);
    if (error instanceof Error && isRecoverableNetworkError(error.message)) {
      return [] as Product[];
    }
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch products"
    );
  }
});

/**
 * Fetch a specific list of products by their IDs.
 * This is used for features like the Saved Items page so we don't have to
 * fetch the entire products table and filter client-side.
 */
export const fetchProductsByIds = createAsyncThunk<
  Product[],
  string[],
  { rejectValue: string }
>("products/fetchProductsByIds", async (productIds, { rejectWithValue }) => {
  try {
    if (!productIds || productIds.length === 0) {
      return [];
    }

    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id,
        name,
        description,
        price,
        admin_price,
        quantity,
        status,
        image_urls,
        category_id,
        categories!inner(id, name)
      `
      )
      .eq("status", "active")
      .in("id", productIds);

    if (error) {
      console.error("Error fetching products by IDs:", error);
      return rejectWithValue(error.message);
    }

    const transformedProducts: Product[] =
      data?.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description || "",
        price: item.price,
        admin_price: item.admin_price,
        cut_price: item.cut_price,
        quantity: item.quantity,
        status: item.status,
        image_urls: normalizeProductImageUrls(item.image_urls),
        category_id: item.category_id,
        category_name: (item.categories as any)?.name || "Unknown",
      })) || [];

    return transformedProducts;
  } catch (error) {
    console.error("Error fetching products by IDs:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch products by IDs"
    );
  }
});

export const fetchProductsByCategory = createAsyncThunk<
  Product[],
  string,
  { rejectValue: string; state: RootState }
>(
  "products/fetchProductsByCategory",
  async (categoryId, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      let query = supabase
        .from("products")
        .select(
          `
        *,
        categories!inner(id, name)
      `
        )
        .eq("status", "active")
        .eq("category_id", categoryId);

      // Filter out products without admin_price for customers
      if (isCustomer) {
        query = query.not("admin_price", "is", null);
      }

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) {
        console.error("Error fetching products by category:", error);
        if (typeof error.message === "string" && isRecoverableNetworkError(error.message)) {
          return [] as Product[];
        }
        return rejectWithValue(error.message);
      }

      // Transform the data to match our Product interface
      const transformedProducts: Product[] =
        data?.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          admin_price: item.admin_price,
          quantity: item.quantity,
          status: item.status,
          image_urls: normalizeProductImageUrls(item.image_urls),
          category_id: item.category_id,
          category_name: (item.categories as any)?.name || "Unknown",
          user_id: item.user_id,
          created_at: item.created_at,
          updated_at: item.updated_at,
          subcategory_ids: item.subcategory_ids || [],
          has_variants: item.has_variants,
          variants: item.variants,
          size_chart_image: item.size_chart_image,
          has_sizes: item.has_sizes,
          sizes: item.sizes,
          has_colors: item.has_colors,
          colors: item.colors,
          has_dimensions: item.has_dimensions,
          dimensions: item.dimensions,
          has_weight: item.has_weight,
          weight: item.weight,
          weight_unit: item.weight_unit,
          has_material: item.has_material,
          material: item.material,
          has_brand: item.has_brand,
          brand: item.brand,
          has_model: item.has_model,
          model: item.model,
          has_warranty: item.has_warranty,
          warranty_period: item.warranty_period,
          warranty_description: item.warranty_description,
          has_specifications: item.has_specifications,
          specifications: item.specifications,
          has_care_instructions: item.has_care_instructions,
          care_instructions: item.care_instructions,
          has_ingredients: item.has_ingredients,
          ingredients: item.ingredients,
          has_expiry_date: item.has_expiry_date,
          expiry_date: item.expiry_date,
          has_condition: item.has_condition,
          condition: item.condition,
          average_rating:
            item.average_rating !== null && item.average_rating !== undefined
              ? parseFloat(item.average_rating.toString())
              : undefined,
          review_count:
            item.review_count !== null && item.review_count !== undefined
              ? parseInt(item.review_count.toString(), 10)
              : undefined,
        })) || [];

      return transformedProducts;
    } catch (error) {
      console.error("Error fetching products by category:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch products by category"
      );
    }
  }
);

export const fetchProductsByPromotionSection = createAsyncThunk<
  Product[],
  string,
  { rejectValue: string; state: RootState }
>(
  "products/fetchProductsByPromotionSection",
  async (promotionSectionId, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const allProducts: Product[] = [];
      const productIds = new Set<string>(); // To avoid duplicates

      // Check if this section has subcategory filter (promotion_section_subcategories)
      const { data: sectionSubcategories } = await supabase
        .from("promotion_section_subcategories")
        .select("subcategory_id")
        .eq("promotion_section_id", promotionSectionId);

      const sectionSubcategoryIds: string[] = (sectionSubcategories || []).map(
        (row: { subcategory_id: string }) => row.subcategory_id,
      );
      const hasSubcategoryFilter = sectionSubcategoryIds.length > 0;

      // Fetch from section product sources (individual, merchants, categories)
      const [individualProductsData, merchantsResult, categoriesResult] =
        await Promise.all([
          fetchAllRowsByRange((from, to) =>
            supabase
              .from("promotion_section_products")
              .select(`products!inner(${PRODUCT_LIST_SELECT_SEARCH})`)
              .eq("promotion_section_id", promotionSectionId)
              .order("id", { ascending: true })
              .range(from, to)
          ),
          supabase
            .from("promotion_section_merchants")
            .select("merchant_id")
            .eq("promotion_section_id", promotionSectionId),
          supabase
            .from("promotion_section_categories")
            .select("category_id")
            .eq("promotion_section_id", promotionSectionId),
        ]);

      if (individualProductsData) {
        individualProductsData.forEach((item: any) => {
          if (
            item.products &&
            item.products.status === "active" &&
            !productIds.has(item.products.id)
          ) {
            // Filter for customers: only include products with admin_price
            if (isCustomer && item.products.admin_price == null) {
              return;
            }
            productIds.add(item.products.id);
            allProducts.push(transformProductFromMinimalSelect(item.products));
          }
        });
      }

      // 2. Fetch merchant-based products
      const merchantsData = merchantsResult.data;

      if (merchantsData && merchantsData.length > 0) {
        const merchantIds = merchantsData.map((m) => m.merchant_id);

        const merchantProductsData = await fetchAllRowsByRange((from, to) => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active")
            .in("user_id", merchantIds);

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          return q.order("created_at", { ascending: false }).range(from, to);
        });

        merchantProductsData.forEach((product: any) => {
          if (!productIds.has(product.id)) {
            productIds.add(product.id);
            allProducts.push(transformProductFromMinimalSelect(product));
          }
        });
      }

      // 3. Fetch category-based products
      const categoriesData = categoriesResult.data;

      if (categoriesData && categoriesData.length > 0) {
        const categoryIds = categoriesData.map((c) => c.category_id);

        const categoryProductsData = await fetchAllRowsByRange((from, to) => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active")
            .in("category_id", categoryIds);

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          return q.order("created_at", { ascending: false }).range(from, to);
        });

        categoryProductsData.forEach((product: any) => {
          if (!productIds.has(product.id)) {
            productIds.add(product.id);
            allProducts.push(transformProductFromMinimalSelect(product));
          }
        });
      }

      // When section has subcategory filter: keep only products in those subcategories (subcategory_ids is JSONB, so filter in memory)
      if (hasSubcategoryFilter && allProducts.length > 0) {
        const filtered = allProducts.filter((product) => {
          const ids = product.subcategory_ids;
          if (!ids || !Array.isArray(ids)) return false;
          return sectionSubcategoryIds.some((id) => ids.includes(id));
        });
        return filtered;
      }

      return allProducts;
    } catch (error) {
      console.error("Error fetching products by promotion section:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch products by promotion section"
      );
    }
  }
);

export const fetchProductsByHomepageSection = createAsyncThunk<
  Product[],
  string,
  { rejectValue: string; state: RootState }
>(
  "products/fetchProductsByHomepageSection",
  async (homepageSectionId, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const allProducts: Product[] = [];
      const productIds = new Set<string>(); // To avoid duplicates

      // Check if this is an urgent delivery section
      const { data: urgentDeliveryData } = await supabase
        .from("urgent_delivery")
        .select("id")
        .eq("id", homepageSectionId)
        .single();

      const isUrgentDelivery = !!urgentDeliveryData;

      if (isUrgentDelivery) {
        const customerPincode = state.userLocation?.pincode ?? null;
        const urgentProducts = await fetchUrgentDeliveryProducts(
          homepageSectionId,
          {
            productSelect: PRODUCT_LIST_SELECT_SEARCH,
            isCustomer,
            pincode: customerPincode,
          },
        );
        return urgentProducts.map(transformProductFromMinimalSelect);
      }

      const matchedCategoryId =
        await findCategoryIdForHomepageSection(homepageSectionId);
      if (matchedCategoryId) {
        const categoryProductsData = await fetchAllRowsByRange((from, to) => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active")
            .eq("category_id", matchedCategoryId);

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          return q.order("created_at", { ascending: false }).range(from, to);
        });

        return categoryProductsData.map(transformProductFromMinimalSelect);
      }

      // 1. Fetch individual products (page past PostgREST 1000-row default)
      const individualProductsData = await fetchAllRowsByRange((from, to) =>
        supabase
          .from("homepage_section_products")
          .select(`products!inner(${PRODUCT_LIST_SELECT_SEARCH})`)
          .eq("homepage_section_id", homepageSectionId)
          .order("id", { ascending: true })
          .range(from, to),
      );

      if (individualProductsData) {
        individualProductsData.forEach((item: any) => {
          if (
            item.products &&
            item.products.status === "active" &&
            !productIds.has(item.products.id)
          ) {
            // Filter for customers: only include products with admin_price
            if (isCustomer && item.products.admin_price == null) {
              return;
            }
            productIds.add(item.products.id);
            allProducts.push(transformProductFromMinimalSelect(item.products));
          }
        });
      }

      // 2. Fetch merchant / category / subcategory links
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

      const merchantsData = merchantsResult.data;
      const linkedSubcategoryIds = (subcategoriesResult.data || []).map(
        (row: any) => row.subcategory_id as string,
      );

      if (merchantsData && merchantsData.length > 0) {
        const merchantIds = merchantsData.map((m) => m.merchant_id);

        const merchantProductsData = await fetchAllRowsByRange((from, to) => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active")
            .in("user_id", merchantIds);

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          return q.order("created_at", { ascending: false }).range(from, to);
        });

        merchantProductsData.forEach((product: any) => {
          if (!productIds.has(product.id)) {
            productIds.add(product.id);
            allProducts.push(transformProductFromMinimalSelect(product));
          }
        });
      }

      // 3. Fetch category-based products
      const categoriesData = categoriesResult.data;

      if (categoriesData && categoriesData.length > 0) {
        const categoryIds = categoriesData.map((c) => c.category_id);

        const categoryProductsData = await fetchAllRowsByRange((from, to) => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active")
            .in("category_id", categoryIds);

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          return q.order("created_at", { ascending: false }).range(from, to);
        });

        categoryProductsData.forEach((product: any) => {
          if (!productIds.has(product.id)) {
            productIds.add(product.id);
            allProducts.push(transformProductFromMinimalSelect(product));
          }
        });
      }

      if (linkedSubcategoryIds.length > 0) {
        return allProducts.filter((product) => {
          const ids = product.subcategory_ids;
          if (!ids || !Array.isArray(ids)) return false;
          return linkedSubcategoryIds.some((id) => ids.includes(id));
        });
      }

      return allProducts;
    } catch (error) {
      console.error("Error fetching products by homepage section:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch products by homepage section"
      );
    }
  }
);

export const searchProducts = createAsyncThunk<
  Product[],
  string,
  { rejectValue: string; state: RootState }
>(
  "products/searchProducts",
  async (searchQuery, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;
      const uniqueResults = await searchProductsAcrossFields(
        searchQuery,
        isCustomer
      );

      // Transform the data to match our Product interface
      const transformedProducts: Product[] = uniqueResults.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        admin_price: item.admin_price,
        cut_price: item.cut_price,
        quantity: item.quantity,
        status: item.status,
        image_urls: normalizeProductImageUrls(item.image_urls),
        category_id: item.category_id,
        category_name: (item.categories as any)?.name || "Unknown",
        sku: item.sku,
        user_id: item.user_id,
        created_at: item.created_at,
        updated_at: item.updated_at,
        subcategory_ids: item.subcategory_ids || [],
        has_variants: item.has_variants,
        variants: item.variants,
        size_chart_image: item.size_chart_image,
        has_sizes: item.has_sizes,
        sizes: item.sizes,
        has_colors: item.has_colors,
        colors: item.colors,
        has_dimensions: item.has_dimensions,
        dimensions: item.dimensions,
        has_weight: item.has_weight,
        weight: item.weight,
        weight_unit: item.weight_unit,
        has_material: item.has_material,
        material: item.material,
        has_brand: item.has_brand,
        brand: item.brand,
        has_model: item.has_model,
        model: item.model,
        has_warranty: item.has_warranty,
        warranty_period: item.warranty_period,
        warranty_description: item.warranty_description,
        has_specifications: item.has_specifications,
        specifications: item.specifications,
        has_care_instructions: item.has_care_instructions,
        care_instructions: item.care_instructions,
        has_ingredients: item.has_ingredients,
        ingredients: item.ingredients,
        has_expiry_date: item.has_expiry_date,
        expiry_date: item.expiry_date,
        has_condition: item.has_condition,
        condition: item.condition,
        average_rating:
          item.average_rating !== null && item.average_rating !== undefined
            ? parseFloat(item.average_rating.toString())
            : undefined,
        review_count:
          item.review_count !== null && item.review_count !== undefined
            ? parseInt(item.review_count.toString(), 10)
            : undefined,
      }));

      return transformedProducts;
    } catch (error) {
      console.error("Error searching products:", error);
      if (error instanceof Error && isRecoverableNetworkError(error.message)) {
        return [] as Product[];
      }
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to search products"
      );
    }
  }
);

// Paginated search products action
export const searchProductsPaginated = createAsyncThunk<
  { products: Product[]; hasMore: boolean; totalCount: number },
  { searchQuery: string; page: number; limit: number },
  { rejectValue: string; state: RootState }
>(
  "products/searchProductsPaginated",
  async ({ searchQuery, page, limit }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const uniqueResults = await searchProductsAcrossFields(
        searchQuery,
        isCustomer
      );

      // Apply pagination to combined results
      const offset = (page - 1) * limit;
      const paginatedResults = uniqueResults.slice(offset, offset + limit);
      const totalCount = uniqueResults.length;
      const hasMore = offset + limit < totalCount;

      const transformedProducts: Product[] = paginatedResults.map(
        transformProductFromMinimalSelect
      );

      return {
        products: transformedProducts,
        hasMore,
        totalCount,
      };
    } catch (error) {
      console.error("Error searching products:", error);
      if (error instanceof Error && isRecoverableNetworkError(error.message)) {
        return { products: [] as Product[], hasMore: false, totalCount: 0 };
      }
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to search products"
      );
    }
  }
);

export const filterProducts = createAsyncThunk<
  Product[],
  {
    searchQuery?: string;
    categoryIds?: string[];
    subcategoryIds?: string[];
    merchantId?: string;
    priceRange?: [number, number];
    colors?: string[];
    sizes?: string[];
    brands?: string[];
    conditions?: string[];
    minRating?: number;
    inStock?: boolean;
  },
  { rejectValue: string; state: RootState }
>("products/filterProducts", async (filters, { rejectWithValue, getState }) => {
  try {
    const state = getState();
    const userProfile = state.auth.userProfile;
    const isCustomer =
      userProfile?.user_type === "customer" || userProfile?.is_client === true;
    const console = __DEV__
      ? globalThis.console
      : ({ ...globalThis.console, log: () => {} } as Console);

    console.log("🚀 ===== FILTER PRODUCTS START =====");
    console.log(
      "🚀 filterProducts action started with filters:",
      JSON.stringify(filters, null, 2)
    );

    let query = supabase
      .from("products")
      .select(
        `
        *,
        categories!inner(id, name)
      `
      )
      .eq("status", "active");

    // Filter out products without admin_price for customers
    if (isCustomer) {
      query = query.not("admin_price", "is", null);
    }

    console.log("📊 Initial query created for active products");
    console.log("🔍 Query details:", {
      table: "products",
      select: "*, categories!inner(id, name)",
      status: "active",
    });

    // Apply search query filter - search in product name, SKU, and category name
    if (filters.searchQuery && filters.searchQuery.trim()) {
      const searchTerm = filters.searchQuery.trim();
      console.log("🔍 Applying search filter for term:", searchTerm);

      // Only apply name/SKU search if we don't have category filters
      // If we have category filters, the search term is likely a category name
      if (!filters.categoryIds || filters.categoryIds.length === 0) {
        // Search in both product name and SKU using or()
        query = query.or(
          `name.ilike.%${searchTerm}%,sku.ilike.%${searchTerm}%,brand.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`
        );
        console.log(
          "✅ Search filter applied to product name and SKU:",
          `%${searchTerm}%`
        );
      } else {
        console.log(
          "⏭️ Skipping name/SKU search because category filters are active"
        );
      }
    }

    // Apply category filter
    if (filters.categoryIds && filters.categoryIds.length > 0) {
      console.log("🏷️ Applying category filter for IDs:", filters.categoryIds);
      console.log("🏷️ Category IDs type:", typeof filters.categoryIds[0]);
      console.log("🏷️ Category IDs length:", filters.categoryIds.length);
      query = query.in("category_id", filters.categoryIds);
      console.log("✅ Category filter applied");
    }

    // Apply merchant filter
    if (filters.merchantId) {
      console.log("🏪 Applying merchant filter for ID:", filters.merchantId);
      query = query.eq("user_id", filters.merchantId);
      console.log("✅ Merchant filter applied");
    }

    // Apply price range filter
    if (filters.priceRange && filters.priceRange.length === 2) {
      const [minPrice, maxPrice] = filters.priceRange;
      console.log("💰 Applying price filter:", minPrice, "to", maxPrice);

      // Always apply min price filter (including when it's 0)
      query = query.gte("price", minPrice);
      console.log("✅ Min price filter applied:", minPrice);

      // Always apply max price filter (including when it's 1000)
      query = query.lte("price", maxPrice);
      console.log("✅ Max price filter applied:", maxPrice);
    }

    // Apply brand filter (if brands exist in database)
    if (filters.brands && filters.brands.length > 0) {
      console.log("🏭 Applying brand filter for:", filters.brands);
      console.log("🏭 Brand filter type:", typeof filters.brands[0]);
      // Only apply if we have products with brands
      query = query.not("brand", "is", null);
      query = query.in("brand", filters.brands);
      console.log("✅ Brand filter applied");
    }

    // Apply condition filter (if conditions exist in database)
    if (filters.conditions && filters.conditions.length > 0) {
      console.log("📦 Applying condition filter for:", filters.conditions);
      // Only apply if we have products with conditions
      query = query.not("condition", "is", null);
      query = query.in("condition", filters.conditions);
      console.log("✅ Condition filter applied");
    }

    // Apply in-stock filter
    if (filters.inStock) {
      console.log("📦 Applying in-stock filter");
      query = query.gt("quantity", 0);
      console.log("✅ In-stock filter applied");
    }

    // Order by creation date
    query = query.order("created_at", { ascending: false });
    console.log("📅 Order by created_at applied");

    console.log("🚀 Executing final query...");
    console.log("🔍 Final query object:", query);

    const { data, error } = await query;

    if (error) {
      console.error("❌ Error filtering products:", error);
      console.error("❌ Error details:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return rejectWithValue(error.message);
    }

    console.log(`✅ Query successful! Found ${data?.length || 0} products`);
    console.log("📊 Raw data sample:", data?.slice(0, 2));
    console.log(
      "📊 Sample category_ids from products:",
      data
        ?.slice(0, 5)
        .map((p) => ({ id: p.id, name: p.name, category_id: p.category_id }))
    );
    console.log(
      "📊 Sample brands from products:",
      data
        ?.slice(0, 10)
        .map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          has_brand: p.has_brand,
        }))
        .filter((p) => p.brand || p.has_brand)
    );

    // Apply color and size filters after fetching data (since they're in JSONB variants)
    let filteredData = data || [];

    // Note: Category name filtering is now handled by the categoryIds filter above
    // This ensures we use the proper database relationship instead of post-processing

    // Filter by colors from variants
    if (filters.colors && filters.colors.length > 0) {
      console.log("🎨 Applying color filter for:", filters.colors);
      console.log("📊 Products before color filter:", filteredData.length);

      filteredData = filteredData.filter((product) => {
        if (!product.variants || !Array.isArray(product.variants)) {
          console.log(`🔍 Product ${product.name}: no variants, skipping`);
          return false;
        }
        const hasMatchingColor = product.variants.some(
          (variant: any) =>
            variant.color && filters.colors!.includes(variant.color)
        );
        console.log(
          `🔍 Product ${product.name}: has matching color? ${hasMatchingColor}`
        );
        return hasMatchingColor;
      });
      console.log(
        `✅ Color filter applied. Products after color filter: ${filteredData.length}`
      );
    }

    // Filter by sizes from variants
    if (filters.sizes && filters.sizes.length > 0) {
      console.log("📏 Applying size filter for:", filters.sizes);
      console.log("📊 Products before size filter:", filteredData.length);

      filteredData = filteredData.filter((product) => {
        if (!product.variants || !Array.isArray(product.variants)) {
          console.log(`🔍 Product ${product.name}: no variants, skipping`);
          return false;
        }
        const hasMatchingSize = product.variants.some(
          (variant: any) =>
            variant.size && filters.sizes!.includes(variant.size)
        );
        console.log(
          `🔍 Product ${product.name}: has matching size? ${hasMatchingSize}`
        );
        return hasMatchingSize;
      });
      console.log(
        `✅ Size filter applied. Products after size filter: ${filteredData.length}`
      );
    }

    // Filter by subcategories (subcategory_ids is a JSONB array)
    if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
      console.log(
        "🏷️ Applying subcategory filter for:",
        filters.subcategoryIds
      );
      console.log(
        "📊 Products before subcategory filter:",
        filteredData.length
      );

      filteredData = filteredData.filter((product) => {
        if (
          !product.subcategory_ids ||
          !Array.isArray(product.subcategory_ids)
        ) {
          console.log(
            `🔍 Product ${product.name}: no subcategory_ids, skipping`
          );
          return false;
        }
        // Check if product's subcategory_ids array contains any of the filter subcategory IDs
        const hasMatchingSubcategory = filters.subcategoryIds!.some(
          (subcategoryId) => product.subcategory_ids.includes(subcategoryId)
        );
        console.log(
          `🔍 Product ${product.name}: has matching subcategory? ${hasMatchingSubcategory}`
        );
        return hasMatchingSubcategory;
      });
      console.log(
        `✅ Subcategory filter applied. Products after subcategory filter: ${filteredData.length}`
      );
    }

    console.log("📊 Final filtered data count:", filteredData.length);
    console.log("📊 Final filtered data sample:", filteredData.slice(0, 2));

    // Transform the data to match our Product interface
    const transformedProducts: Product[] =
      filteredData?.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        admin_price: item.admin_price,
        cut_price: item.cut_price,
        quantity: item.quantity,
        status: item.status,
        image_urls: normalizeProductImageUrls(item.image_urls),
        category_id: item.category_id,
        category_name: (item.categories as any)?.name || "Unknown",
        sku: item.sku,
        user_id: item.user_id,
        created_at: item.created_at,
        updated_at: item.updated_at,
        subcategory_ids: item.subcategory_ids || [],
        has_variants: item.has_variants,
        variants: item.variants,
        size_chart_image: item.size_chart_image,
        has_sizes: item.has_sizes,
        sizes: item.sizes,
        has_colors: item.has_colors,
        colors: item.colors,
        has_dimensions: item.has_dimensions,
        dimensions: item.dimensions,
        has_weight: item.has_weight,
        weight: item.weight,
        weight_unit: item.weight_unit,
        has_material: item.has_material,
        material: item.material,
        has_brand: item.has_brand,
        brand: item.brand,
        has_model: item.has_model,
        model: item.model,
        has_warranty: item.has_warranty,
        warranty_period: item.warranty_period,
        warranty_description: item.warranty_description,
        has_specifications: item.has_specifications,
        specifications: item.specifications,
        has_care_instructions: item.has_care_instructions,
        care_instructions: item.care_instructions,
        has_ingredients: item.has_ingredients,
        ingredients: item.ingredients,
        has_expiry_date: item.has_expiry_date,
        expiry_date: item.expiry_date,
        has_condition: item.has_condition,
        condition: item.condition,
        average_rating:
          item.average_rating !== null && item.average_rating !== undefined
            ? parseFloat(item.average_rating.toString())
            : undefined,
        review_count:
          item.review_count !== null && item.review_count !== undefined
            ? parseInt(item.review_count.toString(), 10)
            : undefined,
      })) || [];

    console.log(
      "✅ Products transformed successfully. Returning",
      transformedProducts.length,
      "products"
    );
    console.log("🚀 ===== FILTER PRODUCTS END =====");
    return transformedProducts;
  } catch (error) {
    console.error("❌ Unexpected error in filterProducts:", error);
    console.error(
      "❌ Error stack:",
      error instanceof Error ? error.stack : "No stack trace"
    );
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to filter products"
    );
  }
});

// Paginated filter products action
export const filterProductsPaginated = createAsyncThunk<
  { products: Product[]; hasMore: boolean; totalCount: number },
  {
    filters: {
      searchQuery?: string;
      categoryIds?: string[];
      subcategoryIds?: string[];
      merchantId?: string;
      priceRange?: [number, number];
      colors?: string[];
      sizes?: string[];
      brands?: string[];
      conditions?: string[];
      minRating?: number;
      inStock?: boolean;
      homepageSectionId?: string;
      promotionSectionId?: string;
      routeCategoryId?: string;
      routeSubcategoryId?: string;
      routeMerchantId?: string;
    };
    page: number;
    limit: number;
  },
  { rejectValue: string; state: RootState }
>(
  "products/filterProductsPaginated",
  async ({ filters, page, limit }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const offset = (page - 1) * limit;
      let allProducts: any[] = [];
      const hasRouteScope = !!(
        filters.homepageSectionId ||
        filters.promotionSectionId ||
        filters.routeCategoryId ||
        filters.routeSubcategoryId ||
        filters.routeMerchantId
      );
      const hasVariantFilters =
        (filters.colors?.length ?? 0) > 0 || (filters.sizes?.length ?? 0) > 0;
      const shouldApplyPriceRange =
        !!filters.priceRange &&
        filters.priceRange.length === 2 &&
        (filters.priceRange[0] > 0 || filters.priceRange[1] < 1000);

      // Fast path: section / urgent listings — resolve IDs once (cached), hydrate one page of rows.
      const isSectionOnlyListing =
        !filters.searchQuery?.trim() &&
        !!(filters.homepageSectionId || filters.promotionSectionId) &&
        !filters.routeCategoryId &&
        !filters.routeSubcategoryId &&
        !filters.routeMerchantId &&
        !(filters.categoryIds && filters.categoryIds.length > 0) &&
        !filters.merchantId &&
        !hasVariantFilters &&
        !shouldApplyPriceRange &&
        !(filters.brands && filters.brands.length > 0) &&
        !(filters.conditions && filters.conditions.length > 0) &&
        !filters.inStock &&
        !(filters.minRating && filters.minRating > 0) &&
        !(filters.subcategoryIds && filters.subcategoryIds.length > 0);

      if (isSectionOnlyListing) {
        const customerPincode =
          (state as any).userLocation?.pincode ?? null;
        const urgentPage = filters.homepageSectionId
          ? await resolveUrgentDeliveryListingPage({
              urgentDeliveryId: filters.homepageSectionId,
              isCustomer,
              pincode: customerPincode,
              offset,
              limit,
              productSelect: PRODUCT_LIST_SELECT_SEARCH,
            })
          : null;

        if (urgentPage) {
          const urgentRows = urgentPage.rows?.length
            ? urgentPage.rows
            : await fetchProductRowsByIds(
                urgentPage.ids,
                PRODUCT_LIST_SELECT_SEARCH,
                isCustomer,
                { requireAdminPrice: false },
              );
          return {
            products: urgentRows.map(transformProductFromMinimalSelect),
            hasMore: urgentPage.hasMore,
            totalCount: urgentPage.totalCount,
          };
        }

        const ids = filters.homepageSectionId
          ? await resolveHomepageSectionProductIds(
              filters.homepageSectionId,
              isCustomer,
              customerPincode,
            )
          : await resolvePromotionSectionProductIds(
              filters.promotionSectionId!,
              isCustomer,
            );
        const totalCount = ids.length;
        const pageIds = ids.slice(offset, offset + limit);
        const rows = await fetchProductRowsByIds(
          pageIds,
          PRODUCT_LIST_SELECT_SEARCH,
          isCustomer,
          { requireAdminPrice: isCustomer },
        );
        return {
          products: rows.map(transformProductFromMinimalSelect),
          hasMore: offset + limit < totalCount,
          totalCount,
        };
      }

      // If searchQuery exists, perform comprehensive search (name, category, SKU, subcategory)
      if (filters.searchQuery && filters.searchQuery.trim()) {
        const searchTerm = filters.searchQuery.trim();
        allProducts = await searchProductsAcrossFields(searchTerm, isCustomer);
      } else {
        if (!hasRouteScope && !hasVariantFilters) {
          const applyPaginatedFilterDbConstraints = (base: any) => {
            let qq = base;
            if (isCustomer) {
              qq = qq.not("admin_price", "is", null);
            }
            if (filters.categoryIds && filters.categoryIds.length > 0) {
              qq = qq.in("category_id", filters.categoryIds);
            }
            if (filters.merchantId) {
              qq = qq.eq("user_id", filters.merchantId);
            }
            if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
              if (filters.subcategoryIds.length === 1) {
                qq = qq.filter(
                  "subcategory_ids",
                  "cs",
                  JSON.stringify([filters.subcategoryIds[0]]),
                );
              }
            }
            if (shouldApplyPriceRange && filters.priceRange) {
              const [minPrice, maxPrice] = filters.priceRange;
              qq = qq.gte("price", minPrice).lte("price", maxPrice);
            }
            if (filters.brands && filters.brands.length > 0) {
              qq = qq.not("brand", "is", null).in("brand", filters.brands);
            }
            if (filters.conditions && filters.conditions.length > 0) {
              qq = qq
                .not("condition", "is", null)
                .in("condition", filters.conditions);
            }
            if (filters.inStock) {
              qq = qq.gt("quantity", 0);
            }
            if ((filters.minRating ?? 0) > 0) {
              qq = qq.gte("average_rating", filters.minRating!);
            }
            return qq;
          };

          let q = applyPaginatedFilterDbConstraints(
            supabase
              .from("products")
              .select(PRODUCT_LIST_SELECT_SEARCH, { count: "exact" })
              .eq("status", "active"),
          );

          const { data, error, count } = await q
            .order("created_at", { ascending: false })
            .range(offset, offset + limit - 1);

          if (error) {
            console.error("Error filtering paginated products:", error);
            return rejectWithValue(error.message);
          }

          let totalCount: number;
          if (typeof count === "number") {
            totalCount = count;
          } else {
            if (__DEV__) {
              console.warn(
                "filterProductsPaginated: PostgREST returned no count; running head count",
              );
            }
            const { count: headCount, error: headError } =
              await applyPaginatedFilterDbConstraints(
                supabase
                  .from("products")
                  .select("id", { count: "exact", head: true })
                  .eq("status", "active"),
              );
            if (headError) {
              console.error(
                "Error in filterProductsPaginated head count:",
                headError,
              );
              totalCount = (data || []).length;
            } else {
              totalCount = typeof headCount === "number" ? headCount : 0;
            }
          }

          const transformedProducts: Product[] = (data || []).map(
            transformProductFromMinimalSelect,
          );

          return {
            products: transformedProducts,
            hasMore: offset + limit < totalCount,
            totalCount,
          };
        }

        // No search query - fetch all matching products (page past PostgREST 1000-row default)
        const buildFilteredProductsQuery = () => {
          let q = supabase
            .from("products")
            .select(PRODUCT_LIST_SELECT_SEARCH)
            .eq("status", "active");

          if (isCustomer) {
            q = q.not("admin_price", "is", null);
          }

          if (filters.categoryIds && filters.categoryIds.length > 0) {
            q = q.in("category_id", filters.categoryIds);
          }

          if (filters.merchantId) {
            q = q.eq("user_id", filters.merchantId);
          }

          if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
            if (filters.subcategoryIds.length === 1) {
              q = q.filter(
                "subcategory_ids",
                "cs",
                JSON.stringify([filters.subcategoryIds[0]]),
              );
            }
          }

          if (shouldApplyPriceRange && filters.priceRange) {
            const [minPrice, maxPrice] = filters.priceRange;
            q = q.gte("price", minPrice).lte("price", maxPrice);
          }

          if (filters.brands && filters.brands.length > 0) {
            q = q.not("brand", "is", null).in("brand", filters.brands);
          }

          if (filters.conditions && filters.conditions.length > 0) {
            q = q
              .not("condition", "is", null)
              .in("condition", filters.conditions);
          }

          if (filters.inStock) {
            q = q.gt("quantity", 0);
          }

          if ((filters.minRating ?? 0) > 0) {
            q = q.gte("average_rating", filters.minRating!);
          }

          return q.order("created_at", { ascending: false });
        };

        try {
          allProducts = await fetchAllRowsByRange((from, to) =>
            buildFilteredProductsQuery().range(from, to)
          );
        } catch (err: any) {
          console.error("Error filtering products:", err);
          return rejectWithValue(
            err?.message ?? "Failed to filter products"
          );
        }
      }

      // Now apply all filters to the products (whether from search or direct query)
      let filteredData = allProducts;

      // Constrain to route context first so filter application remains within current listing scope.
      if (filters.homepageSectionId) {
        const { data: urgentDeliveryData } = await supabase
          .from("urgent_delivery")
          .select("id")
          .eq("id", filters.homepageSectionId)
          .maybeSingle();

        const isUrgentDelivery = !!urgentDeliveryData;
        const allowedProductIds = new Set<string>();

        if (isUrgentDelivery) {
          const customerPincode = state.userLocation?.pincode ?? null;
          const urgentIds = await resolveUrgentDeliveryProductIds(
            filters.homepageSectionId,
            { isCustomer, pincode: customerPincode },
          );
          urgentIds.forEach((id) => allowedProductIds.add(id));
        } else {
          const sectionProductsRows = await fetchAllRowsByRange((from, to) =>
            supabase
              .from("homepage_section_products")
              .select("product_id")
              .eq("homepage_section_id", filters.homepageSectionId)
              .order("id", { ascending: true })
              .range(from, to),
          );

          sectionProductsRows.forEach((row: any) => {
            if (row?.product_id) allowedProductIds.add(row.product_id);
          });

          const [merchantsResult, categoriesResult] = await Promise.all([
            supabase
              .from("homepage_section_merchants")
              .select("merchant_id")
              .eq("homepage_section_id", filters.homepageSectionId),
            supabase
              .from("homepage_section_categories")
              .select("category_id")
              .eq("homepage_section_id", filters.homepageSectionId),
          ]);

          const merchantIds = (merchantsResult.data || []).map(
            (row: any) => row.merchant_id,
          );
          const categoryIds = (categoriesResult.data || []).map(
            (row: any) => row.category_id,
          );

          if (merchantIds.length > 0) {
            const merchantRows = await fetchAllRowsByRange((from, to) => {
              let q = supabase
                .from("products")
                .select("id")
                .eq("status", "active")
                .in("user_id", merchantIds);
              if (isCustomer) q = q.not("admin_price", "is", null);
              return q.order("created_at", { ascending: false }).range(from, to);
            });
            merchantRows.forEach((row: any) => {
              if (row?.id) allowedProductIds.add(row.id);
            });
          }

          if (categoryIds.length > 0) {
            const categoryRows = await fetchAllRowsByRange((from, to) => {
              let q = supabase
                .from("products")
                .select("id")
                .eq("status", "active")
                .in("category_id", categoryIds);
              if (isCustomer) q = q.not("admin_price", "is", null);
              return q.order("created_at", { ascending: false }).range(from, to);
            });
            categoryRows.forEach((row: any) => {
              if (row?.id) allowedProductIds.add(row.id);
            });
          }
        }

        filteredData = filteredData.filter((product: any) =>
          allowedProductIds.has(product.id),
        );
      }

      if (filters.promotionSectionId) {
        const allowedProductIds = new Set<string>();

        const sectionProductsRows = await fetchAllRowsByRange((from, to) =>
          supabase
            .from("promotion_section_products")
            .select("product_id")
            .eq("promotion_section_id", filters.promotionSectionId)
            .order("id", { ascending: true })
            .range(from, to),
        );

        sectionProductsRows.forEach((row: any) => {
          if (row?.product_id) allowedProductIds.add(row.product_id);
        });

        const [merchantsResult, categoriesResult, sectionSubcategoriesResult] =
          await Promise.all([
            supabase
              .from("promotion_section_merchants")
              .select("merchant_id")
              .eq("promotion_section_id", filters.promotionSectionId),
            supabase
              .from("promotion_section_categories")
              .select("category_id")
              .eq("promotion_section_id", filters.promotionSectionId),
            supabase
              .from("promotion_section_subcategories")
              .select("subcategory_id")
              .eq("promotion_section_id", filters.promotionSectionId),
          ]);

        const merchantIds = (merchantsResult.data || []).map(
          (row: any) => row.merchant_id,
        );
        const categoryIds = (categoriesResult.data || []).map(
          (row: any) => row.category_id,
        );
        const sectionSubcategoryIds = (sectionSubcategoriesResult.data || []).map(
          (row: any) => row.subcategory_id,
        );

        if (merchantIds.length > 0) {
          const merchantRows = await fetchAllRowsByRange((from, to) => {
            let q = supabase
              .from("products")
              .select("id")
              .eq("status", "active")
              .in("user_id", merchantIds);
            if (isCustomer) q = q.not("admin_price", "is", null);
            return q.order("created_at", { ascending: false }).range(from, to);
          });
          merchantRows.forEach((row: any) => {
            if (row?.id) allowedProductIds.add(row.id);
          });
        }

        if (categoryIds.length > 0) {
          const categoryRows = await fetchAllRowsByRange((from, to) => {
            let q = supabase
              .from("products")
              .select("id")
              .eq("status", "active")
              .in("category_id", categoryIds);
            if (isCustomer) q = q.not("admin_price", "is", null);
            return q.order("created_at", { ascending: false }).range(from, to);
          });
          categoryRows.forEach((row: any) => {
            if (row?.id) allowedProductIds.add(row.id);
          });
        }

        filteredData = filteredData.filter((product: any) => {
          if (!allowedProductIds.has(product.id)) return false;
          if (sectionSubcategoryIds.length === 0) return true;
          if (!Array.isArray(product.subcategory_ids)) return false;
          return sectionSubcategoryIds.some((id: string) =>
            product.subcategory_ids.includes(id),
          );
        });
      }

      if (filters.routeCategoryId) {
        filteredData = filteredData.filter(
          (product: any) => product.category_id === filters.routeCategoryId,
        );
      }

      if (filters.routeMerchantId) {
        filteredData = filteredData.filter(
          (product: any) => product.user_id === filters.routeMerchantId,
        );
      }

      if (filters.routeSubcategoryId) {
        filteredData = filteredData.filter((product: any) => {
          const ids = product.subcategory_ids;
          return Array.isArray(ids) && ids.includes(filters.routeSubcategoryId);
        });
      }

      // Apply category filter (if not already applied in direct query)
      if (
        filters.searchQuery &&
        filters.categoryIds &&
        filters.categoryIds.length > 0
      ) {
        filteredData = filteredData.filter((product) =>
          filters.categoryIds!.includes(product.category_id)
        );
      }

      // Apply merchant filter (if not already applied in direct query)
      if (filters.searchQuery && filters.merchantId) {
        filteredData = filteredData.filter(
          (product) => product.user_id === filters.merchantId
        );
      }

      // Apply price range filter (if not already applied in direct query)
      if (
        filters.searchQuery &&
        filters.priceRange &&
        shouldApplyPriceRange
      ) {
        const [minPrice, maxPrice] = filters.priceRange;
        filteredData = filteredData.filter(
          (product) => product.price >= minPrice && product.price <= maxPrice
        );
      }

      // Apply brand filter (if not already applied in direct query)
      if (filters.searchQuery && filters.brands && filters.brands.length > 0) {
        filteredData = filteredData.filter(
          (product) => product.brand && filters.brands!.includes(product.brand)
        );
      }

      // Apply condition filter (if not already applied in direct query)
      if (
        filters.searchQuery &&
        filters.conditions &&
        filters.conditions.length > 0
      ) {
        filteredData = filteredData.filter(
          (product) =>
            product.condition && filters.conditions!.includes(product.condition)
        );
      }

      // Apply in-stock filter (if not already applied in direct query)
      if (filters.searchQuery && filters.inStock) {
        filteredData = filteredData.filter((product) => product.quantity > 0);
      }

      if (filters.searchQuery && (filters.minRating ?? 0) > 0) {
        filteredData = filteredData.filter(
          (product) => (product.average_rating ?? 0) >= filters.minRating!,
        );
      }

      // Apply color and size filters after fetching data (since they're in JSONB variants)

      // Filter by colors from variants
      if (filters.colors && filters.colors.length > 0) {
        filteredData = filteredData.filter((product) => {
          if (!product.variants || !Array.isArray(product.variants)) {
            return false;
          }
          return product.variants.some(
            (variant: any) =>
              variant.color && filters.colors!.includes(variant.color)
          );
        });
      }

      // Filter by sizes from variants
      if (filters.sizes && filters.sizes.length > 0) {
        filteredData = filteredData.filter((product) => {
          if (!product.variants || !Array.isArray(product.variants)) {
            return false;
          }
          return product.variants.some(
            (variant: any) =>
              variant.size && filters.sizes!.includes(variant.size)
          );
        });
      }

      // Filter by subcategories (for multi-select, keep client-side OR semantics;
      // for single-select this is mostly already applied at DB level above).
      if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
        filteredData = filteredData.filter((product) => {
          if (
            !product.subcategory_ids ||
            !Array.isArray(product.subcategory_ids)
          ) {
            return false;
          }
          return filters.subcategoryIds!.some((subcategoryId) =>
            product.subcategory_ids.includes(subcategoryId)
          );
        });
      }

      // Apply pagination to filtered results
      const totalCount = filteredData.length;
      const paginatedData = filteredData.slice(offset, offset + limit);
      const hasMore = offset + limit < totalCount;

      const transformedProducts: Product[] = paginatedData.map(
        transformProductFromMinimalSelect
      );

      return {
        products: transformedProducts,
        hasMore,
        totalCount,
      };
    } catch (error) {
      console.error("Error filtering products:", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to filter products"
      );
    }
  }
);

// Paginated products actions
export const fetchProductsPaginated = createAsyncThunk<
  { products: Product[]; hasMore: boolean; totalCount: number },
  { page: number; limit: number; categoryId?: string },
  { rejectValue: string; state: RootState }
>(
  "products/fetchProductsPaginated",
  async ({ page, limit, categoryId }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const offset = (page - 1) * limit;

      let query = supabase
        .from("products")
        .select(PRODUCT_LIST_SELECT, { count: "exact" })
        .eq("status", "active");

      // Filter out products without admin_price for customers
      if (isCustomer) {
        query = query.not("admin_price", "is", null);
      }

      query = query
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (categoryId) {
        query = query.eq("category_id", categoryId);
      }

      const { data, error, count } = await query;

      if (error) {
        console.error("Error fetching paginated products:", error);
        if (typeof error.message === "string" && isRecoverableNetworkError(error.message)) {
          return { products: [] as Product[], hasMore: false, totalCount: 0 };
        }
        return rejectWithValue(error.message);
      }

      // Transform the data to match our Product interface
      const transformedProducts: Product[] =
        data?.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          admin_price: item.admin_price,
          quantity: item.quantity,
          status: item.status,
          image_urls: normalizeProductImageUrls(item.image_urls),
          category_id: item.category_id,
          category_name: (item.categories as any)?.name || "Unknown",
          user_id: item.user_id,
          created_at: item.created_at,
          updated_at: item.updated_at,
          subcategory_ids: item.subcategory_ids || [],
          has_variants: item.has_variants,
          variants: item.variants,
          size_chart_image: item.size_chart_image,
          has_sizes: item.has_sizes,
          sizes: item.sizes,
          has_colors: item.has_colors,
          colors: item.colors,
          has_dimensions: item.has_dimensions,
          dimensions: item.dimensions,
          has_weight: item.has_weight,
          weight: item.weight,
          weight_unit: item.weight_unit,
          has_material: item.has_material,
          material: item.material,
          has_brand: item.has_brand,
          brand: item.brand,
          has_model: item.has_model,
          model: item.model,
          has_warranty: item.has_warranty,
          warranty_period: item.warranty_period,
          warranty_description: item.warranty_description,
          has_specifications: item.has_specifications,
          specifications: item.specifications,
          has_care_instructions: item.has_care_instructions,
          care_instructions: item.care_instructions,
          has_ingredients: item.has_ingredients,
          ingredients: item.ingredients,
          has_expiry_date: item.has_expiry_date,
          expiry_date: item.expiry_date,
          has_condition: item.has_condition,
          condition: item.condition,
          average_rating:
            item.average_rating !== null && item.average_rating !== undefined
              ? parseFloat(item.average_rating.toString())
              : undefined,
          review_count:
            item.review_count !== null && item.review_count !== undefined
              ? parseInt(item.review_count.toString(), 10)
              : undefined,
        })) || [];

      const totalCount = count || 0;
      const hasMore = offset + limit < totalCount;

      return {
        products: transformedProducts,
        hasMore,
        totalCount,
      };
    } catch (error) {
      console.error("Error fetching paginated products:", error);
      if (error instanceof Error && isRecoverableNetworkError(error.message)) {
        return { products: [] as Product[], hasMore: false, totalCount: 0 };
      }
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch paginated products"
      );
    }
  }
);
