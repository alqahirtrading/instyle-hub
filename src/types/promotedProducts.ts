export interface PromotedProduct {
  id: string;
  product_id: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  // Include product details
  product?: {
    id: string;
    name: string;
    price: number;
    image_urls?: string[];
    description?: string;
    category_id?: string;
    user_id?: string;
  };
}
