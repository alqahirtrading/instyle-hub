export type LaunchAdLinkType =
  | "category"
  | "product"
  | "subcategory"
  | "homepage_section";

export type LaunchAdHomeRoute = "/(tabs)" | "/(tabs)/dashboard";

export interface LaunchAd {
  id: string;
  image: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  link_type: LaunchAdLinkType;
  category_id?: string | null;
  product_id?: string | null;
  subcategory_id?: string | null;
  homepage_section_id?: string | null;
  category_name?: string | null;
  product_name?: string | null;
  subcategory_name?: string | null;
  homepage_section_name?: string | null;
  created_at?: string;
  updated_at?: string;
}
