import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { RootState } from "../store/store";
import { Product } from "../types/products";
import { PromotionSection, PromotionSectionsMetadataResult } from "../types/promotionSections";

const PRODUCT_LIST_SELECT = `
  id,
  name,
  description,
  price,
  admin_price,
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
  variants
`;

// Helper function to transform product data
function transformProduct(item: any): Product | null {
  if (!item) return null;

  return {
    id: item.id,
    name: item.name,
    description: item.description || "",
    price: item.price || 0,
    admin_price: item.admin_price,
    quantity: item.quantity || 0,
    status: item.status,
    image_urls: item.image_urls || [],
    category_id: item.category_id,
    category_name: (item.categories as any)?.name || "Unknown",
    sku: item.sku,
    user_id: item.user_id,
    created_at: item.created_at,
    updated_at: item.updated_at,
    subcategory_ids: item.subcategory_ids || [],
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
  };
}

// Lightweight: fetch only section metadata (no products). Used for initial home load.
export const fetchPromotionSectionsMetadata = createAsyncThunk<
  PromotionSectionsMetadataResult,
  void,
  { rejectValue: string }
>(
  "promotionSections/fetchPromotionSectionsMetadata",
  async (_, { rejectWithValue }) => {
    try {
      const now = new Date().toISOString();

      const [sectionsResponse, settingsResponse] = await Promise.all([
        supabase
          .from("promotion_sections")
          .select(
            "id, title, start_time, end_time, is_active, created_at, updated_at, image"
          )
          .eq("is_active", true)
          .lte("start_time", now)
          .gte("end_time", now)
          .order("created_at", { ascending: false }),
        supabase.rpc("get_spotlight_auto_scroll"),
      ]);

      const { data: sectionsData, error: sectionsError } = sectionsResponse;

      if (sectionsError) {
        console.error(
          "Error fetching promotion sections metadata:",
          sectionsError
        );
        return rejectWithValue(sectionsError.message);
      }

      if (settingsResponse.error) {
        console.warn(
          "Error fetching spotlight settings:",
          settingsResponse.error
        );
      }

      let spotlightAutoScroll = false;
      if (typeof settingsResponse.data === "boolean") {
        spotlightAutoScroll = settingsResponse.data;
      } else if (settingsResponse.data?.auto_scroll === true) {
        spotlightAutoScroll = true;
      }

      if (!sectionsData || sectionsData.length === 0) {
        return { sections: [], spotlightAutoScroll };
      }

      const sections = sectionsData.map((section) => ({
        id: section.id,
        title: section.title,
        start_time: section.start_time,
        end_time: section.end_time,
        is_active: section.is_active,
        created_at: section.created_at,
        updated_at: section.updated_at,
        image: section.image,
        products: [] as Product[],
      }));

      return { sections, spotlightAutoScroll };
    } catch (error) {
      console.error("Error fetching promotion sections metadata:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch promotion sections"
      );
    }
  }
);

export const fetchSpotlightSettings = createAsyncThunk<
  boolean,
  void,
  { rejectValue: string }
>(
  "promotionSections/fetchSpotlightSettings",
  async (_, { rejectWithValue }) => {
    try {
      // Prefer RPC (works for anon via security definer); fall back to table read.
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "get_spotlight_auto_scroll"
      );

      if (!rpcError && typeof rpcData === "boolean") {
        return rpcData;
      }

      if (rpcError && __DEV__) {
        console.warn(
          "Spotlight RPC unavailable, falling back to table read:",
          rpcError.message
        );
      }

      for (let attempt = 0; attempt < 15; attempt++) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) break;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }

      const { data, error } = await supabase
        .from("spotlight_settings")
        .select("auto_scroll")
        .eq("singleton_key", true)
        .maybeSingle();

      if (error) {
        console.warn("Error fetching spotlight settings:", error);
        return rejectWithValue(error.message);
      }

      return data?.auto_scroll === true;
    } catch (error) {
      console.error("Error fetching spotlight settings:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch spotlight settings"
      );
    }
  }
);

// Legacy: fetch full sections with products. Kept for backward compatibility.
export const fetchPromotionSections = createAsyncThunk<
  PromotionSection[],
  void,
  { rejectValue: string; state: RootState }
>("promotionSections/fetchPromotionSections", async (_, { rejectWithValue, getState }) => {
  try {
    const state = getState();
    const userProfile = state.auth.userProfile;
    const isCustomer =
      userProfile?.user_type === "customer" || userProfile?.is_client === true;

    const now = new Date().toISOString();

    // Fetch active promotion sections
    const { data: sectionsData, error: sectionsError } = await supabase
      .from("promotion_sections")
      .select("*")
      .eq("is_active", true)
      .lte("start_time", now)
      .gte("end_time", now)
      .order("created_at", { ascending: false });

    if (sectionsError) {
      console.error("Error fetching promotion sections:", sectionsError);
      return rejectWithValue(sectionsError.message);
    }

    if (!sectionsData || sectionsData.length === 0) {
      return [];
    }

    // For each section, fetch products from all three sources
    const sectionsWithProducts: PromotionSection[] = await Promise.all(
      sectionsData.map(async (section) => {
        const allProducts: Product[] = [];
        const productIds = new Set<string>();

        const [individualProductsResult, merchantsResult, categoriesResult] =
          await Promise.all([
            supabase
              .from("promotion_section_products")
              .select(`products!inner(${PRODUCT_LIST_SELECT})`)
              .eq("promotion_section_id", section.id),
            supabase
              .from("promotion_section_merchants")
              .select("merchant_id")
              .eq("promotion_section_id", section.id),
            supabase
              .from("promotion_section_categories")
              .select("category_id")
              .eq("promotion_section_id", section.id),
          ]);

        const individualProductsData = individualProductsResult.data;

        if (individualProductsData) {
          individualProductsData.forEach((item: any) => {
            if (
              item.products &&
              item.products.status === "active" &&
              !productIds.has(item.products.id)
            ) {
              if (isCustomer && item.products.admin_price == null) {
                return;
              }
              productIds.add(item.products.id);
              const product = transformProduct(item.products);
              if (product) allProducts.push(product);
            }
          });
        }

        // 2. Fetch merchant-based products
        const merchantsData = merchantsResult.data;

        if (merchantsData && merchantsData.length > 0) {
          const merchantIds = merchantsData.map((m) => m.merchant_id);

          let merchantProductsQuery = supabase
            .from("products")
            .select(
              PRODUCT_LIST_SELECT
            )
            .eq("status", "active")
            .in("user_id", merchantIds);

          if (isCustomer) {
            merchantProductsQuery = merchantProductsQuery.not(
              "admin_price",
              "is",
              null
            );
          }

          const { data: merchantProductsData } = await merchantProductsQuery;

          if (merchantProductsData) {
            merchantProductsData.forEach((product: any) => {
              if (!productIds.has(product.id)) {
                productIds.add(product.id);
                const transformed = transformProduct(product);
                if (transformed) allProducts.push(transformed);
              }
            });
          }
        }

        // 3. Fetch category-based products
        const categoriesData = categoriesResult.data;

        if (categoriesData && categoriesData.length > 0) {
          const categoryIds = categoriesData.map((c) => c.category_id);

          let categoryProductsQuery = supabase
            .from("products")
            .select(
              PRODUCT_LIST_SELECT
            )
            .eq("status", "active")
            .in("category_id", categoryIds);

          if (isCustomer) {
            categoryProductsQuery = categoryProductsQuery.not(
              "admin_price",
              "is",
              null
            );
          }

          const { data: categoryProductsData } = await categoryProductsQuery;

          if (categoryProductsData) {
            categoryProductsData.forEach((product: any) => {
              if (!productIds.has(product.id)) {
                productIds.add(product.id);
                const transformed = transformProduct(product);
                if (transformed) allProducts.push(transformed);
              }
            });
          }
        }

        return {
          id: section.id,
          title: section.title,
          start_time: section.start_time,
          end_time: section.end_time,
          is_active: section.is_active,
          created_at: section.created_at,
          updated_at: section.updated_at,
          image: section.image,
          products: allProducts,
        };
      })
    );

    // Filter out sections with no products
    return sectionsWithProducts.filter((section) => section.products.length > 0);
  } catch (error) {
    console.error("Error fetching promotion sections:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to fetch promotion sections"
    );
  }
});

