import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchUrgentDeliveryProductsForEdge } from "../_shared/urgentDeliveryProducts.ts";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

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

const DEFAULT_SECTION_PAGE = 1;
const DEFAULT_SECTION_PAGE_SIZE = 5;
const DEFAULT_MAX_PRODUCTS_PER_SECTION = 8;
const DEFAULT_PLACEMENT = "end_of_feed";
const SECTION_PLACEMENT_PREFIX = "after_section:";
/** System anchors that sit above the bottom feed — always returned on page 1. */
const MID_PAGE_PLACEMENT_ANCHORS = new Set([
  "after_quick_deals",
  "after_search",
  "after_top_ad_strip",
  "after_main_banner",
  "after_stacked_ads",
  "after_promo_offers",
  "after_spotlight",
]);

interface HomepageSectionDto {
  id: string;
  title: string;
  section_type: "banner" | "simple" | "special" | "urgent" | "timed_sale";
  position: number;
  placement_after?: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  image?: string | null;
  banner_images?: string[];
  background_image?: string | null;
  background_color?: string | null;
  merchant_id?: string | null;
  category_id?: string | null;
  urgent_delivery_id?: string | null;
  products: any[];
  categoryIds?: string[];
  subcategoryIds?: string[];
  subcategories?: Array<{
    id: string;
    name: string;
    category_id: string;
    image?: string | null;
  }>;
  displayMode?: "products" | "subcategories";
}

function sortSectionsRaw(a: any, b: any): number {
  if (a.section_type === "urgent" && b.section_type !== "urgent") return -1;
  if (a.section_type !== "urgent" && b.section_type === "urgent") return 1;
  if (a.position !== b.position) return a.position - b.position;
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

function getRawPlacement(section: any): string {
  return section.placement_after || DEFAULT_PLACEMENT;
}

/**
 * Mid-page sections (system anchors + after_section chains rooted there)
 * always load on page 1. Only end_of_feed (+ its children) are paginated.
 */
function partitionSectionsByPlacement(allSections: any[]): {
  midPage: any[];
  feed: any[];
} {
  const byId = new Map<string, any>();
  allSections.forEach((section) => byId.set(section.id, section));

  const isMidPageRoot = (
    section: any,
    visiting: Set<string> = new Set(),
  ): boolean => {
    const placement = getRawPlacement(section);
    if (MID_PAGE_PLACEMENT_ANCHORS.has(placement)) return true;
    if (placement === DEFAULT_PLACEMENT) return false;
    if (placement.startsWith(SECTION_PLACEMENT_PREFIX)) {
      const parentId = placement.slice(SECTION_PLACEMENT_PREFIX.length);
      if (!parentId || visiting.has(parentId)) return false;
      const parent = byId.get(parentId);
      if (!parent) return false;
      visiting.add(parentId);
      return isMidPageRoot(parent, visiting);
    }
    return false;
  };

  const midPage: any[] = [];
  const feed: any[] = [];
  for (const section of allSections) {
    if (isMidPageRoot(section)) midPage.push(section);
    else feed.push(section);
  }
  return { midPage, feed };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  }

  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL(req.url);
    const sectionPage = Math.max(
      1,
      parseInt(
        url.searchParams.get("section_page") ?? String(DEFAULT_SECTION_PAGE),
        10,
      ) || DEFAULT_SECTION_PAGE,
    );
    const sectionPageSize = Math.min(
      20,
      Math.max(
        1,
        parseInt(
          url.searchParams.get("section_page_size") ??
            String(DEFAULT_SECTION_PAGE_SIZE),
          10,
        ) || DEFAULT_SECTION_PAGE_SIZE,
      ),
    );
    const maxProductsPerSection = Math.min(
      50,
      Math.max(
        1,
        parseInt(
          url.searchParams.get("max_products_per_section") ??
            String(DEFAULT_MAX_PRODUCTS_PER_SECTION),
          10,
        ) || DEFAULT_MAX_PRODUCTS_PER_SECTION,
      ),
    );
    const customerPincode =
      String(url.searchParams.get("pincode") ?? "").replace(/\D/g, "").trim() ||
      null;

    const now = new Date().toISOString();

    // Auto-deactivate expired records so admin/app stay consistent.
    await Promise.all([
      supabase
        .from("homepage_sections")
        .update({ is_active: false })
        .eq("is_active", true)
        .not("end_time", "is", null)
        .lt("end_time", now),
      supabase
        .from("urgent_delivery")
        .update({ is_active: false })
        .eq("is_active", true)
        .not("end_time", "is", null)
        .lt("end_time", now),
    ]);

    const { data: sectionsData, error: sectionsError } = await supabase
      .from("homepage_sections")
      .select("*")
      .eq("is_active", true)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });

    if (sectionsError) {
      return new Response(JSON.stringify({ error: sectionsError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Urgent plans are shown as home quick-deal badges (separate fetch).
    // Keep them out of this feed so pagination loads CMS sections only.
    const allSectionsRaw = [...(sectionsData || [])].sort(sortSectionsRaw);

    if (allSectionsRaw.length === 0) {
      return new Response(
        JSON.stringify({
          sections: [],
          page: sectionPage,
          pageSize: sectionPageSize,
          totalSections: 0,
          totalFeedSections: 0,
          hasMore: false,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Paginate only the bottom feed. Mid-page placement anchors always
    // ship on page 1 so scrolling never inserts content above the viewport.
    const { midPage, feed } = partitionSectionsByPlacement(allSectionsRaw);
    const feedStart = (sectionPage - 1) * sectionPageSize;
    const feedEnd = feedStart + sectionPageSize;
    const feedPageRaw = feed.slice(feedStart, feedEnd);
    const pageSectionsRaw =
      sectionPage === 1 ? [...midPage, ...feedPageRaw] : feedPageRaw;
    const hasMore = feedEnd < feed.length;
    const totalSections = allSectionsRaw.length;
    const totalFeedSections = feed.length;

    const sectionsWithProducts: HomepageSectionDto[] = await Promise.all(
      pageSectionsRaw.map(async (section: any) => {
        const allProducts: any[] = [];
        const productIds = new Set<string>();

        if (section.section_type === "urgent" && section.urgent_delivery_id) {
          const urgentProducts = await fetchUrgentDeliveryProductsForEdge(
            supabase,
            section.urgent_delivery_id,
            PRODUCT_LIST_SELECT_HOMEPAGE,
            customerPincode,
          );

          urgentProducts.forEach((product: any) => {
            if (!productIds.has(product.id)) {
              productIds.add(product.id);
              allProducts.push(product);
            }
          });
        } else {
          const sectionId = section.id;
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

          const merchantIds = merchantsData?.length
            ? merchantsData.map((m: any) => m.merchant_id)
            : [];
          const categoryIds = categoriesData?.length
            ? categoriesData.map((c: any) => c.category_id)
            : [];

          const hasProducts = (individualProductsData?.length ?? 0) > 0;
          const hasMerchants = merchantIds.length > 0;
          const hasCategories = categoryIds.length > 0;
          const hasSubcategories = linkedSubcategoryIds.length > 0;

          const isSubcategoryRail =
            section.section_type === "simple" &&
            hasCategories &&
            !hasProducts &&
            !hasMerchants &&
            !hasSubcategories;

          if (isSubcategoryRail) {
            const { data: subcategoryRows } = await supabase
              .from("subcategories")
              .select("id, name, category_id, image")
              .in("category_id", categoryIds)
              .neq("status", "deleted")
              .order("name", { ascending: true });

            let bannerImages: string[] = [];
            if (section.banner_images) {
              try {
                bannerImages = Array.isArray(section.banner_images)
                  ? section.banner_images
                  : JSON.parse(section.banner_images as string);
              } catch {
                bannerImages = [];
              }
            }

            return {
              id: section.id,
              title: section.title,
              section_type: section.section_type,
              position: section.position || 0,
              placement_after: section.placement_after || "end_of_feed",
              start_time: section.start_time,
              end_time: section.end_time,
              is_active: section.is_active,
              created_at: section.created_at,
              updated_at: section.updated_at,
              image: section.image,
              banner_images: bannerImages,
              background_image: section.background_image ?? null,
              background_color: section.background_color ?? null,
              merchant_id: section.merchant_id ?? null,
              category_id: section.category_id ?? null,
              urgent_delivery_id: section.urgent_delivery_id ?? null,
              products: [],
              categoryIds,
              subcategoryIds: [],
              subcategories: subcategoryRows || [],
              displayMode: "subcategories" as const,
            };
          }

          if (individualProductsData) {
            individualProductsData.forEach((item: any) => {
              const product = item.products;
              if (
                product &&
                product.status === "active" &&
                !productIds.has(product.id)
              ) {
                productIds.add(product.id);
                allProducts.push(product);
              }
            });
          }

          const merchantProductsPromise = merchantIds.length
            ? supabase
                .from("products")
                .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                .eq("status", "active")
                .in("user_id", merchantIds)
            : Promise.resolve({ data: null, error: null });

          // When subcategories are selected, load products from linked categories
          // then filter by subcategory_ids. Otherwise expand full category products.
          const categoryProductsPromise = categoryIds.length
            ? supabase
                .from("products")
                .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                .eq("status", "active")
                .in("category_id", categoryIds)
            : Promise.resolve({ data: null, error: null });

          const [merchantProductsResult, categoryProductsResult] =
            await Promise.all([
              merchantProductsPromise,
              categoryProductsPromise,
            ]);

          if (merchantProductsResult.data) {
            merchantProductsResult.data.forEach((product: any) => {
              if (!productIds.has(product.id)) {
                productIds.add(product.id);
                allProducts.push(product);
              }
            });
          }
          if (categoryProductsResult.data) {
            categoryProductsResult.data.forEach((product: any) => {
              if (!productIds.has(product.id)) {
                productIds.add(product.id);
                allProducts.push(product);
              }
            });
          }

          if (hasSubcategories) {
            const filtered = allProducts.filter((product: any) => {
              const ids = product.subcategory_ids;
              if (!ids || !Array.isArray(ids)) return false;
              return linkedSubcategoryIds.some((id: string) =>
                ids.includes(id),
              );
            });
            allProducts.length = 0;
            filtered.forEach((product: any) => allProducts.push(product));
          }

          // Attach junction metadata for client
          (section as any).__categoryIds = categoryIds;
          (section as any).__subcategoryIds = linkedSubcategoryIds;
        }

        const limitedProducts = allProducts.slice(0, maxProductsPerSection);

        let bannerImages: string[] = [];
        if (section.banner_images) {
          try {
            bannerImages = Array.isArray(section.banner_images)
              ? section.banner_images
              : JSON.parse(section.banner_images as string);
          } catch {
            bannerImages = [];
          }
        }

        return {
          id: section.id,
          title: section.title,
          section_type: section.section_type,
          position: section.position || 0,
          placement_after: section.placement_after || "end_of_feed",
          start_time: section.start_time,
          end_time: section.end_time,
          is_active: section.is_active,
          created_at: section.created_at,
          updated_at: section.updated_at,
          image: section.image,
          banner_images: bannerImages,
          background_image: section.background_image ?? null,
          background_color: section.background_color ?? null,
          merchant_id: section.merchant_id ?? null,
          category_id: section.category_id ?? null,
          urgent_delivery_id: section.urgent_delivery_id ?? null,
          products: limitedProducts,
          categoryIds: (section as any).__categoryIds ?? [],
          subcategoryIds: (section as any).__subcategoryIds ?? [],
          subcategories: [],
          displayMode: "products" as const,
        };
      }),
    );

    // Auto-deactivate empty homepage sections (not urgent delivery plans).
    // Keep banner sections untouched because they can be content-only.
    // Urgent delivery plans must stay active until end_time or manual admin deactivate —
    // never mutate urgent_delivery.is_active based on empty product resolution.
    const emptyRegularSectionIds = sectionsWithProducts
      .filter(
        (section) =>
          section.section_type !== "banner" &&
          section.section_type !== "urgent" &&
          section.displayMode !== "subcategories" &&
          (!section.products || section.products.length === 0),
      )
      .map((section) => section.id);

    if (emptyRegularSectionIds.length > 0) {
      await supabase
        .from("homepage_sections")
        .update({ is_active: false })
        .in("id", emptyRegularSectionIds)
        .eq("is_active", true);
    }

    // Hide empty rails from the feed without changing admin active state.
    const eligibleSections = sectionsWithProducts.filter(
      (section) =>
        section.section_type === "banner" ||
        (section.displayMode === "subcategories" &&
          (section.subcategories?.length ?? 0) > 0) ||
        (section.products && section.products.length > 0),
    );

    return new Response(
      JSON.stringify({
        sections: eligibleSections,
        page: sectionPage,
        pageSize: sectionPageSize,
        totalSections,
        totalFeedSections,
        hasMore,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("[homepage-sections-paginated] Unexpected error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
