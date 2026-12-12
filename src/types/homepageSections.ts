import { Product } from "./products";
import { Subcategory } from "./categories";

export interface HomepageSection {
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
  image?: string;
  banner_images?: string[];
  background_image?: string;
  background_color?: string;
  merchant_id?: string;
  category_id?: string;
  products: Product[];
  productsLoaded?: boolean;
  urgent_delivery_id?: string;
  /** Category IDs linked via homepage_section_categories */
  categoryIds?: string[];
  /** Subcategory IDs linked via homepage_section_subcategories */
  subcategoryIds?: string[];
  /** Populated when displayMode is "subcategories" */
  subcategories?: Subcategory[];
  /**
   * simple + categories-only → "subcategories" (show subcategory cards)
   * otherwise → "products"
   */
  displayMode?: "products" | "subcategories";
}

