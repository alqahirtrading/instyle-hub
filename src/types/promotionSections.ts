import { Product } from "./products";

export interface PromotionSection {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  image?: string;
  products: Product[];
}

export interface SpotlightSettings {
  auto_scroll: boolean;
}

export interface PromotionSectionsMetadataResult {
  sections: PromotionSection[];
  spotlightAutoScroll: boolean;
}

