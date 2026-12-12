import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isWithinIndiaDailyWindow } from "../_shared/indiaActiveHours.ts";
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

interface HomepageSectionDto {
  id: string;
  title: string;
  section_type: "banner" | "simple" | "special" | "urgent";
  position: number;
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
}

function sortSectionsRaw(a: any, b: any): number {
  if (a.section_type === "urgent" && b.section_type !== "urgent") return -1;
  if (a.section_type !== "urgent" && b.section_type === "urgent") return 1;
  if (a.position !== b.position) return a.position - b.position;
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: { ...corsHeaders, "Access-Control-Allow-Methods": "GET, OPTIONS" },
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
    const sectionPage = Math.max(1, parseInt(url.searchParams.get("section_page") ?? String(DEFAULT_SECTION_PAGE), 10) || DEFAULT_SECTION_PAGE);
    const sectionPageSize = Math.min(20, Math.max(1, parseInt(url.searchParams.get("section_page_size") ?? String(DEFAULT_SECTION_PAGE_SIZE), 10) || DEFAULT_SECTION_PAGE_SIZE));
    const maxProductsPerSection = Math.min(50, Math.max(1, parseInt(url.searchParams.get("max_products_per_section") ?? String(DEFAULT_MAX_PRODUCTS_PER_SECTION), 10) || DEFAULT_MAX_PRODUCTS_PER_SECTION));
    const customerPincode =
      String(url.searchParams.get("pincode") ?? "").replace(/\D/g, "").trim() ||
      null;

    const now = new Date().toISOString();

    const { data: sectionsData, error: sectionsError } = await supabase
      .from("homepage_sections")
      .select("*")
      .eq("is_active", true)
      .or(`start_time.is.null,start_time.lte.${now}`)
      .or(`end_time.is.null,end_time.gte.${now}`)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });

    if (sectionsError) {
      return new Response(JSON.stringify({ error: sectionsError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: urgentDeliveryData, error: urgentDeliveryError } = await supabase
      .from("urgent_delivery")
      .select("*")
      .eq("is_active", true)
      .eq("is_home_screen", false)
      .lte("start_time", now)
      .gte("end_time", now)
      .order("delivery_time_minutes", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (urgentDeliveryError) {
      // log but continue
    }

    const urgentSections = (urgentDeliveryData || [])
      .filter((urgent: any) =>
        isWithinIndiaDailyWindow(urgent.active_start_time, urgent.active_end_time),
      )
      .map((urgent: any) => ({
      id: urgent.id,
      title: urgent.title,
      section_type: "urgent" as const,
      position: -1,
      start_time: urgent.start_time,
      end_time: urgent.end_time,
      is_active: urgent.is_active,
      created_at: urgent.created_at,
      updated_at: urgent.updated_at,
      image: urgent.image,
      banner_images: [] as string[],
      background_image: null as string | null,
      background_color: null as string | null,
      merchant_id: null as string | null,
      category_id: null as string | null,
      urgent_delivery_id: urgent.id as string,
      active_start_time: urgent.active_start_time ?? null,
      active_end_time: urgent.active_end_time ?? null,
    }));

    const allSectionsRaw = [...urgentSections, ...(sectionsData || [])].sort(sortSectionsRaw);
    const totalSections = allSectionsRaw.length;

    if (allSectionsRaw.length === 0) {
      return new Response(
        JSON.stringify({
          sections: [],
          page: sectionPage,
          pageSize: sectionPageSize,
          totalSections: 0,
          hasMore: false,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const start = (sectionPage - 1) * sectionPageSize;
    const end = start + sectionPageSize;
    const pageSections = allSectionsRaw.slice(start, end);
    const hasMore = end < allSectionsRaw.length;

    const sectionsWithProducts: HomepageSectionDto[] = await Promise.all(
      pageSections.map(async (section: any) => {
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
          const [hasProductsCheck, hasMerchantsCheck, hasCategoriesCheck] = await Promise.all([
            supabase.from("homepage_section_products").select("id").eq("homepage_section_id", sectionId).limit(1).maybeSingle(),
            supabase.from("homepage_section_merchants").select("id").eq("homepage_section_id", sectionId).limit(1).maybeSingle(),
            supabase.from("homepage_section_categories").select("id").eq("homepage_section_id", sectionId).limit(1).maybeSingle(),
          ]);

          if (hasProductsCheck.data || hasMerchantsCheck.data || hasCategoriesCheck.data) {
            const [individualProductsResult, merchantsResult, categoriesResult] = await Promise.all([
              supabase.from("homepage_section_products").select(`products!inner(${PRODUCT_LIST_SELECT_HOMEPAGE})`).eq("homepage_section_id", sectionId),
              supabase.from("homepage_section_merchants").select("merchant_id").eq("homepage_section_id", sectionId),
              supabase.from("homepage_section_categories").select("category_id").eq("homepage_section_id", sectionId),
            ]);

            const individualProductsData = individualProductsResult.data;
            const merchantsData = merchantsResult.data;
            const categoriesData = categoriesResult.data;

            if (individualProductsData) {
              individualProductsData.forEach((item: any) => {
                const product = item.products;
                if (product && product.status === "active" && !productIds.has(product.id)) {
                  productIds.add(product.id);
                  allProducts.push(product);
                }
              });
            }

            const merchantIds = merchantsData?.length ? merchantsData.map((m: any) => m.merchant_id) : [];
            const categoryIds = categoriesData?.length ? categoriesData.map((c: any) => c.category_id) : [];

            const merchantProductsPromise = merchantIds.length
              ? supabase.from("products").select(PRODUCT_LIST_SELECT_HOMEPAGE).eq("status", "active").in("user_id", merchantIds)
              : Promise.resolve({ data: null, error: null });
            const categoryProductsPromise = categoryIds.length
              ? supabase.from("products").select(PRODUCT_LIST_SELECT_HOMEPAGE).eq("status", "active").in("category_id", categoryIds)
              : Promise.resolve({ data: null, error: null });

            const [merchantProductsResult, categoryProductsResult] = await Promise.all([merchantProductsPromise, categoryProductsPromise]);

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
          }
        }

        const limitedProducts = allProducts.slice(0, maxProductsPerSection);

        let bannerImages: string[] = [];
        if (section.banner_images) {
          try {
            bannerImages = Array.isArray(section.banner_images) ? section.banner_images : JSON.parse(section.banner_images as string);
          } catch {
            bannerImages = [];
          }
        }

        return {
          id: section.id,
          title: section.title,
          section_type: section.section_type,
          position: section.position || 0,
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
        };
      })
    );

    const filteredSections = sectionsWithProducts.filter(
      (section) =>
        section.section_type === "banner" ||
        section.section_type === "urgent" ||
        (section.products && section.products.length > 0)
    );

    return new Response(
      JSON.stringify({
        sections: filteredSections,
        page: sectionPage,
        pageSize: sectionPageSize,
        totalSections,
        hasMore,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[homepage-sections-paginated] Unexpected error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
