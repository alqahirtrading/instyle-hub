import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isWithinIndiaDailyWindow } from "../_shared/indiaActiveHours.ts";
import { fetchUrgentDeliveryProductsForEdge } from "../_shared/urgentDeliveryProducts.ts";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Initialize Supabase client with service role key for full read access
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Lightweight product fields for homepage lists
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

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  }

  if (req.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const url = new URL(req.url);
    const customerPincode =
      String(url.searchParams.get("pincode") ?? "").replace(/\D/g, "").trim() ||
      null;
    const now = new Date().toISOString();
    console.log("[homepage-edge] Fetching homepage sections for now:", now);

    // Fetch active homepage sections
    const { data: sectionsData, error: sectionsError } = await supabase
      .from("homepage_sections")
      .select("*")
      .eq("is_active", true)
      .or(`start_time.is.null,start_time.lte.${now}`)
      .or(`end_time.is.null,end_time.gte.${now}`)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });

    if (sectionsError) {
      console.error(
        "[homepage-edge] Error fetching homepage_sections:",
        sectionsError,
      );
      return new Response(
        JSON.stringify({ error: sectionsError.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Fetch active urgent delivery records
    const { data: urgentDeliveryData, error: urgentDeliveryError } =
      await supabase
        .from("urgent_delivery")
        .select("*")
        .eq("is_active", true)
        .eq("is_home_screen", false)
        .lte("start_time", now)
        .gte("end_time", now)
        .order("delivery_time_minutes", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false });

    if (urgentDeliveryError) {
      console.error(
        "[homepage-edge] Error fetching urgent_delivery:",
        urgentDeliveryError,
      );
    }

    console.log("[homepage-edge] Base query results", {
      sectionsCount: sectionsData?.length ?? 0,
      urgentCount: urgentDeliveryData?.length ?? 0,
    });

    // Convert urgent_delivery records into synthetic homepage sections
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

    const allSectionsRaw = [...urgentSections, ...(sectionsData || [])];

    if (allSectionsRaw.length === 0) {
      console.log("[homepage-edge] No sections found, returning empty list");
      return new Response(JSON.stringify({ sections: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For each section, gather its products
    const sectionsWithProducts: HomepageSectionDto[] = await Promise.all(
      allSectionsRaw.map(async (section: any) => {
        const allProducts: any[] = [];
        const productIds = new Set<string>();

        if (
          section.section_type === "urgent" &&
          section.urgent_delivery_id
        ) {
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

          // Quick configuration check to avoid unnecessary queries
          const [
            hasProductsCheck,
            hasMerchantsCheck,
            hasCategoriesCheck,
          ] = await Promise.all([
            supabase
              .from("homepage_section_products")
              .select("id")
              .eq("homepage_section_id", sectionId)
              .limit(1)
              .maybeSingle(),
            supabase
              .from("homepage_section_merchants")
              .select("id")
              .eq("homepage_section_id", sectionId)
              .limit(1)
              .maybeSingle(),
            supabase
              .from("homepage_section_categories")
              .select("id")
              .eq("homepage_section_id", sectionId)
              .limit(1)
              .maybeSingle(),
          ]);

          if (
            !hasProductsCheck.data &&
            !hasMerchantsCheck.data &&
            !hasCategoriesCheck.data
          ) {
            console.log(
              "[homepage-edge] Section has no product configuration, returning empty products",
              { sectionId },
            );
          } else {
            // Fetch individual products, merchant-based products, and category-based products in parallel
            const [
              individualProductsResult,
              merchantsResult,
              categoriesResult,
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
            ]);

            const individualProductsData = individualProductsResult.data;
            const merchantsData = merchantsResult.data;
            const categoriesData = categoriesResult.data;

            if (individualProductsResult.error) {
              console.error(
                "[homepage-edge] Error fetching individual section products",
                individualProductsResult.error,
              );
            }
            if (merchantsResult.error) {
              console.error(
                "[homepage-edge] Error fetching section merchants",
                merchantsResult.error,
              );
            }
            if (categoriesResult.error) {
              console.error(
                "[homepage-edge] Error fetching section categories",
                categoriesResult.error,
              );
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

            const merchantIds =
              merchantsData && merchantsData.length > 0
                ? merchantsData.map((m: any) => m.merchant_id)
                : [];

            const categoryIds =
              categoriesData && categoriesData.length > 0
                ? categoriesData.map((c: any) => c.category_id)
                : [];

            const merchantProductsPromise =
              merchantIds.length > 0
                ? supabase
                  .from("products")
                  .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                  .eq("status", "active")
                  .in("user_id", merchantIds)
                : Promise.resolve({ data: null, error: null });

            const categoryProductsPromise =
              categoryIds.length > 0
                ? supabase
                  .from("products")
                  .select(PRODUCT_LIST_SELECT_HOMEPAGE)
                  .eq("status", "active")
                  .in("category_id", categoryIds)
                : Promise.resolve({ data: null, error: null });

            const [
              merchantProductsResult,
              categoryProductsResult,
            ] = await Promise.all([
              merchantProductsPromise,
              categoryProductsPromise,
            ]);

            if (merchantProductsResult.error) {
              console.error(
                "[homepage-edge] Error fetching merchant products",
                merchantProductsResult.error,
              );
            }
            if (categoryProductsResult.error) {
              console.error(
                "[homepage-edge] Error fetching category products",
                categoryProductsResult.error,
              );
            }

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

        // Parse banner_images JSONB if present
        let bannerImages: string[] = [];
        if (section.banner_images) {
          try {
            bannerImages = Array.isArray(section.banner_images)
              ? section.banner_images
              : JSON.parse(section.banner_images as string);
          } catch (e) {
            console.error(
              "[homepage-edge] Error parsing banner_images:",
              e,
            );
            bannerImages = [];
          }
        }

        const resultSection: HomepageSectionDto = {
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
          products: allProducts,
        };

        console.log(
          "[homepage-edge] Section products aggregated",
          {
            sectionId: resultSection.id,
            sectionType: resultSection.section_type,
            productsCount: resultSection.products.length,
          },
        );

        return resultSection;
      }),
    );

    // Filter: keep banner/urgent even if no products; others must have at least one product
    const filteredSections = sectionsWithProducts.filter((section) =>
      section.section_type === "banner" ||
      section.section_type === "urgent" ||
      (section.products && section.products.length > 0)
    );

    console.log("[homepage-edge] Returning sections", {
      totalSections: filteredSections.length,
    });

    return new Response(
      JSON.stringify({ sections: filteredSections }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("[homepage-edge] Unexpected error:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});

