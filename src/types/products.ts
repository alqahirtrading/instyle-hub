export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  admin_price?: number;
  cut_price?: number;
  quantity: number;
  status: string;
  image_urls: string[];
  category_id: string;
  category_name: string;
  sku?: string;
  user_id?: string;
  created_at?: string;
  updated_at?: string;

  // Optional dynamic fields
  subcategory_ids?: string[];
  subcategories?: Array<{
    id: string;
    name: string;
    category_id: string;
  }>;

  // New variants structure
  has_variants?: boolean;
  variants?: Array<{
    id: string;
    size: string | null;
    color: string | null;
    quantity: number;
  }>;
  has_size_chart?: boolean;
  size_chart_image?: string; // Kept for backward compatibility
  size_chart_data?: {
    columns: string[];
    rows: Array<Record<string, string>>;
  };
  has_videos?: boolean;
  video_urls?: string[];

  // Legacy fields for backward compatibility
  has_sizes?: boolean;
  sizes?: string[];
  has_colors?: boolean;
  colors?: string[];
  has_dimensions?: boolean;
  dimensions?: {
    length?: string;
    width?: string;
    height?: string;
    unit?: string;
  };
  has_weight?: boolean;
  weight?: number | string;
  weight_unit?: string;
  has_material?: boolean;
  material?: string;
  has_brand?: boolean;
  brand?: string;
  has_model?: boolean;
  model?: string;
  has_warranty?: boolean;
  warranty_period?: number;
  warranty_description?: string;
  has_specifications?: boolean;
  specifications?: {
    text?: string;
  };
  has_care_instructions?: boolean;
  care_instructions?: string;
  has_ingredients?: boolean;
  ingredients?: string;
  has_expiry_date?: boolean;
  expiry_date?: string;
  has_condition?: boolean;
  condition?: string;

  // Product ratings (automatically maintained by database triggers)
  average_rating?: number;
  review_count?: number;
}
