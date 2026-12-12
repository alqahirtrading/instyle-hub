import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { RootState } from "../store/store";
import { HomepageSection } from "../types/homepageSections";
import { Subcategory } from "../types/categories";
import { Product } from "../types/products";
import { fetchHomepageFromEdge, fetchHomepageFromEdgePaginated } from "../services/homepageService";
import { fetchUrgentDeliveryProducts } from "../utils/urgentDeliveryProducts";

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
  has_size_chart,
  size_chart_image,
  size_chart_data,
  has_videos,
  video_urls,
  has_sizes,
  sizes,
  has_colors,
  colors
`;

/** Products-table-only select for homepage section product lists. No joins; only columns from products table. productDetail loads full data on navigation. */
const PRODUCT_LIST_SELECT_HOMEPAGE = `
  id,
  name,
  price,
  admin_price,
  cut_price,
  quantity,
  has_variants,
  variants,
  image_urls,
  status,
  category_id,
  subcategory_ids,
  average_rating,
  review_count
`;

// Helper function to transform product data
function transformProduct(item: any): Product | null {
  if (!item) return null;

  return {
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    price: item.price ?? 0,
    admin_price: item.admin_price,
    cut_price: item.cut_price,
    quantity: item.quantity ?? 0,
    status: item.status,
    image_urls: item.image_urls ?? [],
    category_id: item.category_id ?? "",
    category_name: "Unknown",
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
    average_rating:
      item.average_rating !== null && item.average_rating !== undefined
        ? parseFloat(item.average_rating.toString())
        : undefined,
    review_count:
      item.review_count !== null && item.review_count !== undefined
        ? parseInt(item.review_count.toString(), 10)
        : undefined,
  };
}

function mapEdgeSectionToHomepageSection(section: any): HomepageSection {
  const rawProducts: any[] = Array.isArray(section.products)
    ? section.products
    : [];
  const products: Product[] = [];
  const productIds = new Set<string>();
  rawProducts.forEach((item) => {
    if (!item || !item.id || productIds.has(item.id)) return;
    productIds.add(item.id);
    const transformed = transformProduct(item);
    if (transformed) products.push(transformed);
  });

  const displayMode: HomepageSection["displayMode"] =
    section.displayMode === "subcategories" ? "subcategories" : "products";
  const subcategories: Subcategory[] = Array.isArray(section.subcategories)
    ? section.subcategories.map((s: any) => ({
        id: s.id,
        name: s.name,
        category_id: s.category_id,
        image: s.image ?? undefined,
      }))
    : [];

  return {
    id: section.id,
    title: section.title,
    section_type: section.section_type,
    position: section.position ?? 0,
    placement_after: section.placement_after ?? "end_of_feed",
    start_time: section.start_time,
    end_time: section.end_time,
    is_active: section.is_active,
    created_at: section.created_at,
    updated_at: section.updated_at,
    image: section.image,
    banner_images: section.banner_images ?? [],
    background_image: section.background_image,
    background_color: section.background_color,
    merchant_id: section.merchant_id,
    category_id: section.category_id,
    urgent_delivery_id: section.urgent_delivery_id,
    categoryIds: Array.isArray(section.categoryIds) ? section.categoryIds : [],
    subcategoryIds: Array.isArray(section.subcategoryIds)
      ? section.subcategoryIds
      : [],
    subcategories,
    displayMode,
    products,
    productsLoaded:
      section.section_type === "banner" ||
      displayMode === "subcategories" ||
      products.length > 0,
  };
}

/** Convert simple category-only sections into subcategory rails (works even if edge is outdated). */
async function enrichSimpleCategoryOnlySections(
  sections: HomepageSection[],
): Promise<HomepageSection[]> {
  const candidates = sections.filter(
    (section) =>
      section.section_type === "simple" &&
      section.displayMode !== "subcategories",
  );
  if (candidates.length === 0) return sections;

  const enriched = await Promise.all(
    candidates.map(async (section) => {
      const [
        productsCheck,
        merchantsCheck,
        categoriesResult,
        subcategoriesResult,
      ] = await Promise.all([
        supabase
          .from("homepage_section_products")
          .select("id")
          .eq("homepage_section_id", section.id)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("homepage_section_merchants")
          .select("id")
          .eq("homepage_section_id", section.id)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("homepage_section_categories")
          .select("category_id")
          .eq("homepage_section_id", section.id),
        supabase
          .from("homepage_section_subcategories")
          .select("subcategory_id")
          .eq("homepage_section_id", section.id),
      ]);

      const categoryIds = (categoriesResult.data || []).map(
        (row: any) => row.category_id as string,
      );
      const subcategoryIds = (subcategoriesResult.data || []).map(
        (row: any) => row.subcategory_id as string,
      );

      const isCategoryOnly =
        categoryIds.length > 0 &&
        !productsCheck.data &&
        !merchantsCheck.data &&
        subcategoryIds.length === 0;

      if (!isCategoryOnly) {
        return {
          ...section,
          categoryIds,
          subcategoryIds,
          displayMode: "products" as const,
        };
      }

      const { data: subcategoryRows } = await supabase
        .from("subcategories")
        .select("id, name, category_id, image")
        .in("category_id", categoryIds)
        .neq("status", "deleted")
        .order("name", { ascending: true });

      return {
        ...section,
        products: [],
        productsLoaded: true,
        categoryIds,
        subcategoryIds: [],
        subcategories: (subcategoryRows || []) as Subcategory[],
        displayMode: "subcategories" as const,
      };
    }),
  );

  const byId = new Map(enriched.map((section) => [section.id, section]));
  return sections.map((section) => byId.get(section.id) ?? section);
}

async function fetchAllSectionsFromHomepageNew(
  maxProductsPerSection = 8,
  pincode?: string | null,
): Promise<any[]> {
  const allSections: any[] = [];
  const seenSectionIds = new Set<string>();
  let page = 1;
  const pageSize = 20;
  const maxPages = 10;

  while (page <= maxPages) {
    const result = await fetchHomepageFromEdgePaginated(
      page,
      pageSize,
      maxProductsPerSection,
      pincode,
    );
    const sections = Array.isArray(result.sections) ? result.sections : [];

    sections.forEach((section: any) => {
      if (!section?.id || seenSectionIds.has(section.id)) return;
      seenSectionIds.add(section.id);
      allSections.push(section);
    });

    if (!result.hasMore || sections.length === 0) break;
    page += 1;
  }

  return allSections;
}

// Fetch only section metadata without products
export const fetchHomepageSectionsMetadata = createAsyncThunk<
  HomepageSection[],
  void,
  { rejectValue: string; state: RootState }
>(
  "homepageSections/fetchHomepageSectionsMetadata",
  async (_, { rejectWithValue, getState }) => {
    try {
      const customerPincode =
        (getState() as RootState).userLocation?.pincode ?? null;
      const allSectionsData = await fetchAllSectionsFromHomepageNew(
        8,
        customerPincode,
      );

      // Parse banner_images JSONB if it exists and return sections without products
      const sectionsMetadata: HomepageSection[] = await enrichSimpleCategoryOnlySections(
        allSectionsData.map((section) => {
          const mapped = mapEdgeSectionToHomepageSection(section);
          if (mapped.displayMode === "subcategories") {
            return mapped;
          }
          return {
            ...mapped,
            products: [],
            productsLoaded: false,
          };
        }),
      );

      console.log(
        "[homepageSectionsActions] fetchHomepageSectionsMetadata mapped sections",
        {
          totalSections: sectionsMetadata.length,
          sample: sectionsMetadata.slice(0, 3).map((s) => ({
            id: s.id,
            title: s.title,
            section_type: s.section_type,
          })),
        },
      );

      return sectionsMetadata;
    } catch (error) {
      console.error(
        "[homepageSectionsActions] Unexpected error fetching homepage sections metadata",
        error,
      );
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch homepage sections metadata",
      );
    }
  },
);

// Fetch products for a specific section
export const fetchHomepageSectionProducts = createAsyncThunk<
  {
    sectionId: string;
    products: Product[];
    displayMode?: "products" | "subcategories";
    categoryIds?: string[];
    subcategoryIds?: string[];
    subcategories?: Subcategory[];
  },
  string,
  { rejectValue: string; state: RootState }
>(
  "homepageSections/fetchHomepageSectionProducts",
  async (sectionId, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      // Find the section in state to determine if it's urgent
      const section = state.homepageSections.sections.find(
        (s) => s.id === sectionId,
      );
      const isUrgentDelivery =
        section?.section_type === "urgent" && section?.urgent_delivery_id;

      console.log(
        "[homepageSectionsActions] fetchHomepageSectionProducts starting",
        {
          sectionId,
          isUrgentDelivery,
          sectionType: section?.section_type,
        },
      );

      if (section?.displayMode === "subcategories") {
        return {
          sectionId,
          products: [],
          displayMode: "subcategories",
          categoryIds: section.categoryIds ?? [],
          subcategoryIds: [],
          subcategories: section.subcategories ?? [],
        };
      }

      const allProducts: Product[] = [];
      const productIds = new Set<string>();

      // Handle urgent delivery sections differently
      if (isUrgentDelivery && section?.urgent_delivery_id) {
        const customerPincode =
          (state as any).userLocation?.pincode ?? null;
        const urgentProducts = await fetchUrgentDeliveryProducts(
          section.urgent_delivery_id,
          {
            productSelect: PRODUCT_LIST_SELECT_HOMEPAGE,
            isCustomer,
            pincode: customerPincode,
          },
        );

        console.log(
          "[homepageSectionsActions] Urgent products query result",
          { count: urgentProducts.length },
        );

        urgentProducts.forEach((product: any) => {
          if (!productIds.has(product.id)) {
            productIds.add(product.id);
            const transformed = transformProduct(product);
            if (transformed) allProducts.push(transformed);
          }
        });
      } else {
        const [
          individualProductsResult,
          merchantsResult,
          categoriesResult,
          subcategoriesResult,
        ] = await Promise.all([
          supabase
            .from("homepage_section_products")
            .select(`products!inner(${PRODUCT_LIST_SELECT_HOMEPAGE})`)
            .eq("homepage_section_id", sectionId),
          supabase
            .from("homepage_section_merchants")
            .select("merchant_id")
            .eq("homepage_section_id", sectionId),
          supabase
            .from("homepage_section_categories")
            .select("category_id")
            .eq("homepage_section_id", sectionId),
          supabase
            .from("homepage_section_subcategories")
            .select("subcategory_id")
            .eq("homepage_section_id", sectionId),
        ]);

        const individualProductsData = individualProductsResult.data;
        const merchantsData = merchantsResult.data;
        const categoriesData = categoriesResult.data;
        const linkedSubcategoryIds = (subcategoriesResult.data || []).map(
          (row: any) => row.subcategory_id as string,
        );

        const merchantIds =
          merchantsData && merchantsData.length > 0
            ? merchantsData.map((m) => m.merchant_id)
            : [];
        const categoryIds =
          categoriesData && categoriesData.length > 0
            ? categoriesData.map((c) => c.category_id)
            : [];

        const hasProducts = (individualProductsData?.length ?? 0) > 0;
        const hasMerchants = merchantIds.length > 0;
        const hasCategories = categoryIds.length > 0;
        const hasSubcategories = linkedSubcategoryIds.length > 0;

        if (
          section?.section_type === "simple" &&
          hasCategories &&
          !hasProducts &&
          !hasMerchants &&
          !hasSubcategories
        ) {
          const { data: subcategoryRows } = await supabase
            .from("subcategories")
            .select("id, name, category_id, image")
            .in("category_id", categoryIds)
            .neq("status", "deleted")
            .order("name", { ascending: true });

          return {
            sectionId,
            products: [],
            displayMode: "subcategories" as const,
            categoryIds,
            subcategoryIds: [],
            subcategories: (subcategoryRows || []) as Subcategory[],
          };
        }

        if (
          !hasProducts &&
          !hasMerchants &&
          !hasCategories
        ) {
          return {
            sectionId,
            products: [],
            displayMode: "products",
            categoryIds: [],
            subcategoryIds: [],
            subcategories: [],
          };
        }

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

        const merchantProductsPromise =
          merchantIds.length > 0
            ? (() => {
                let query = supabase
                  .from("products")
                  .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                  .eq("status", "active")
                  .in("user_id", merchantIds);

                if (isCustomer) {
                  query = query.not("admin_price", "is", null);
                }

                return query;
              })()
            : Promise.resolve({ data: null, error: null });

        const categoryProductsPromise =
          categoryIds.length > 0
            ? (() => {
                let query = supabase
                  .from("products")
                  .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                  .eq("status", "active")
                  .in("category_id", categoryIds);

                if (isCustomer) {
                  query = query.not("admin_price", "is", null);
                }

                return query;
              })()
            : Promise.resolve({ data: null, error: null });

        const [merchantProductsResult, categoryProductsResult] =
          await Promise.all([merchantProductsPromise, categoryProductsPromise]);

        if (merchantProductsResult.data) {
          merchantProductsResult.data.forEach((product: any) => {
            if (!productIds.has(product.id)) {
              productIds.add(product.id);
              const transformed = transformProduct(product);
              if (transformed) allProducts.push(transformed);
            }
          });
        }

        if (categoryProductsResult.data) {
          categoryProductsResult.data.forEach((product: any) => {
            if (!productIds.has(product.id)) {
              productIds.add(product.id);
              const transformed = transformProduct(product);
              if (transformed) allProducts.push(transformed);
            }
          });
        }

        if (hasSubcategories) {
          const filtered = allProducts.filter((product) => {
            const ids = product.subcategory_ids;
            if (!ids || !Array.isArray(ids)) return false;
            return linkedSubcategoryIds.some((id) => ids.includes(id));
          });
          return {
            sectionId,
            products: filtered,
            displayMode: "products",
            categoryIds,
            subcategoryIds: linkedSubcategoryIds,
            subcategories: [],
          };
        }

        return {
          sectionId,
          products: allProducts,
          displayMode: "products",
          categoryIds,
          subcategoryIds: linkedSubcategoryIds,
          subcategories: [],
        };
      }

      return {
        sectionId,
        products: allProducts,
        displayMode: "products",
      };
    } catch (error) {
      console.error(
        "[homepageSectionsActions] Unexpected error fetching homepage section products",
        error,
      );
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch homepage section products",
      );
    }
  },
);

export const fetchHomepageSections = createAsyncThunk<
  HomepageSection[],
  void,
  { rejectValue: string; state: RootState }
>(
  "homepageSections/fetchHomepageSections",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const userProfile = state.auth.userProfile;
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      const customerPincode = state.userLocation?.pincode ?? null;
      const allSectionsData = await fetchAllSectionsFromHomepageNew(
        12,
        customerPincode,
      );
      const mappedSections: HomepageSection[] = (allSectionsData || []).map(
        (section: any) => {
          const rawProducts: any[] = Array.isArray(section.products)
            ? section.products
            : [];
          const products: Product[] = [];
          const productIds = new Set<string>();

          rawProducts.forEach((item) => {
            if (!item || !item.id || item.status !== "active") return;
            if (isCustomer && item.admin_price == null) return;
            if (productIds.has(item.id)) return;
            productIds.add(item.id);
            const transformed = transformProduct(item);
            if (transformed) products.push(transformed);
          });

          return {
            id: section.id,
            title: section.title,
            section_type: section.section_type,
            position: section.position ?? 0,
            placement_after: section.placement_after ?? "end_of_feed",
            start_time: section.start_time,
            end_time: section.end_time,
            is_active: section.is_active,
            created_at: section.created_at,
            updated_at: section.updated_at,
            image: section.image,
            banner_images: section.banner_images ?? [],
            background_image: section.background_image,
            background_color: section.background_color,
            merchant_id: section.merchant_id,
            category_id: section.category_id,
            urgent_delivery_id: section.urgent_delivery_id,
            products,
            productsLoaded: section.section_type !== "banner",
          };
        },
      );

      return mappedSections;
    } catch (error) {
      console.error("Error fetching homepage sections:", error);
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch homepage sections",
      );
    }
  },
);

// Fetch homepage sections + products from Supabase Edge Function (/homepage)
export const fetchHomepageFromEdgeThunk = createAsyncThunk<
  HomepageSection[],
  void,
  { rejectValue: string; state: RootState }
>(
  "homepageSections/fetchHomepageFromEdge",
  async (_, { rejectWithValue, getState }) => {
    try {
      console.log(
        "[homepageSectionsActions] fetchHomepageFromEdgeThunk starting",
      );
      const customerPincode =
        (getState() as RootState).userLocation?.pincode ?? null;
      const { sections } = await fetchHomepageFromEdge(customerPincode);

      const mappedSections: HomepageSection[] = await enrichSimpleCategoryOnlySections(
        (sections || []).map(mapEdgeSectionToHomepageSection),
      );

      console.log(
        "[homepageSectionsActions] fetchHomepageFromEdgeThunk finished",
        {
          sectionsCount: mappedSections.length,
        },
      );

      return mappedSections;
    } catch (error: any) {
      console.error(
        "[homepageSectionsActions] Error fetching homepage from edge function:",
        error,
      );
      return rejectWithValue(
        error?.message ||
          "Failed to fetch homepage from edge function",
      );
    }
  },
);

export const fetchHomepageFromEdgePaginatedThunk = createAsyncThunk<
  { sections: HomepageSection[]; page: number; pageSize: number; totalSections: number; hasMore: boolean },
  { page: number; pageSize?: number; maxProductsPerSection?: number; append?: boolean },
  { rejectValue: string; state: RootState }
>(
  "homepageSections/fetchHomepageFromEdgePaginated",
  async (
    { page, pageSize = 5, maxProductsPerSection, append = false },
    { rejectWithValue, getState },
  ) => {
    try {
      const customerPincode =
        (getState() as RootState).userLocation?.pincode ?? null;
      const result = await fetchHomepageFromEdgePaginated(
        page,
        pageSize,
        maxProductsPerSection,
        customerPincode,
      );

      const mappedSections: HomepageSection[] = (
        result.sections || []
      ).map(mapEdgeSectionToHomepageSection);

      if (__DEV__) {
        console.log(
          "[homepageSections] Page",
          result.page,
          "→",
          mappedSections.length,
          "sections, hasMore:",
          result.hasMore,
          "maxProductsPerSection:",
          maxProductsPerSection ?? "default",
        );
      }
      return {
        sections: mappedSections,
        page: result.page,
        pageSize: result.pageSize,
        totalSections: result.totalSections,
        hasMore: result.hasMore,
      };
    } catch (error: any) {
      console.error(
        "[homepageSectionsActions] fetchHomepageFromEdgePaginated failed:",
        error?.message ?? error
      );
      return rejectWithValue(
        error?.message ?? "Failed to fetch homepage from paginated edge function"
      );
    }
  }
);
