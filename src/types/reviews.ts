export interface Review {
  id: string;
  customer_id: string;
  merchant_id: string;
  product_id: string;
  order_id: string;
  rating: number;
  review_text?: string;
  images?: string[];
  created_at: string;
  updated_at: string;
}

export interface CreateReviewData {
  customer_id: string;
  merchant_id: string;
  product_id: string;
  order_id: string;
  rating: number;
  review_text?: string;
  images?: string[];
}

export interface UpdateReviewData {
  rating?: number;
  review_text?: string;
  images?: string[];
}
