export type HomeAdBannerPlacement = "top_strip" | "stacked_promo";

export type HomeAdBannerLinkType =
  | "none"
  | "category"
  | "product"
  | "subcategory"
  | "external";

export interface HomeAdBanner {
  id: string;
  title: string;
  image: string;
  placement: HomeAdBannerPlacement;
  position: number;
  is_active: boolean;
  start_time: string;
  end_time: string;
  show_ad_badge: boolean;
  link_type: HomeAdBannerLinkType;
  category_id?: string | null;
  product_id?: string | null;
  subcategory_id?: string | null;
  category_name?: string | null;
  product_name?: string | null;
  subcategory_name?: string | null;
  external_url?: string | null;
  created_at?: string;
  updated_at?: string;
}
