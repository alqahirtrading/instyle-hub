import type { RefundRequest } from "./refunds";

export interface UserAddress {
  id: string;
  user_id: string;
  name: string;
  full_address: string;
  phone?: string;
  pincode?: string;
  delivery_instructions?: string;
  is_default: boolean;
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
}

export interface CreateUserAddressData {
  name: string;
  full_address: string;
  phone?: string;
  pincode?: string;
  delivery_instructions?: string;
  is_default?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface Order {
  id: string;
  user_id: string;
  product_owner_id: string; // ID of the product owner/merchant (kept for backward compatibility)
  merchant_ids: string[]; // Array of merchant IDs (all merchants with items in this order)
  order_number: string;
  order_id: string; // Merchant-prefixed order ID (e.g., "JO001", "AB1234")
  status:
    | "pending"
    | "ongoing"
    | "assigning_delivery"
    | "packing"
    | "picked"
    | "in_transit"
    | "completed"
    | "cancelled"
    | "refund_in_progress"
    | "refund_approved"
    | "refund_rejected";
  payment_method: "cash_on_delivery" | "card";
  payment_status: "pending" | "paid" | "failed";
  // Customer-facing prices (not shown to merchants)
  subtotal: number; // Customer subtotal - NOT shown to merchants
  delivery_fee: number; // Delivery fee - NOT shown to merchants
  discount: number; // Discount - NOT shown to merchants
  total_amount: number; // Customer total - NOT shown to merchants (merchants see sum of order_items.total_price instead)
  platform_fee?: number; // Platform fee - NOT shown to merchants
  // Price breakdown fields (NOT shown to merchants)
  base_delivery_fee?: number;
  urgent_delivery_fee?: number;
  promo_discount?: number;
  promo_delivery_discount?: number;
  delivery_address_id?: string;
  delivery_address?: UserAddress;
  // Snapshot of delivery address at time of order creation
  delivery_address_name?: string;
  delivery_address_full?: string;
  delivery_address_phone?: string;
  delivery_address_pincode?: string;
  delivery_address_latitude?: number;
  delivery_address_longitude?: number;
  estimated_delivery_date?: string;
  notes?: string;
  promo_code_id?: string;
  // Razorpay fields
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  // Tracking fields
  tracking_number?: string;
  current_location?: string;
  current_latitude?: number;
  current_longitude?: number;
  delivery_person_id?: string;
  delivery_person_name?: string;
  delivery_person_phone?: string;
  order_items: OrderItem[];
  status_history?: OrderStatusHistory[];
  payment_date?: string;
  completed_at?: string;
  invoice?: Invoice;
  refund_request?: RefundRequest;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_description?: string;
  product_price: number; // Merchant price (what merchant receives)
  admin_price?: number; // Customer/admin price (only visible to customers)
  quantity: number;
  total_price: number; // Total at merchant price (product_price * quantity)
  total_price_admin?: number; // Total at admin price (admin_price * quantity, only visible to customers)

  // Enhanced product details
  product_image_urls?: string[];
  product_category_name?: string;
  product_brand?: string;
  product_model?: string;
  product_material?: string;
  product_weight?: number | string;
  product_weight_unit?: string;
  product_dimensions?: {
    length?: string;
    width?: string;
    height?: string;
    unit?: string;
  };
  product_specifications?: any;
  product_care_instructions?: string;
  product_warranty_period?: number;
  product_warranty_description?: string;
  product_condition?: string;
  product_expiry_date?: string;

  // Product variant information
  selected_size?: string;
  selected_color?: string;
  selected_variant?: any;

  // Additional fields that may be added at runtime
  sku?: string;

  // Order management fields
  item_status?:
    | "ordered"
    | "processing"
    | "packed"
    | "shipped"
    | "delivered"
    | "returned"
    | "cancelled";
  item_notes?: string;
  return_reason?: string;
  return_date?: string;

  created_at: string;
  updated_at?: string;
}

export interface CreateOrderData {
  payment_method: "cash_on_delivery" | "card";
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total_amount: number;
  platform_fee?: number;
  merchant_ids?: string[]; // Array of merchant IDs (all merchants with items in this order)
  delivery_address_id: string;
  notes?: string;
  promo_code_id?: string;
  // Price breakdown fields
  base_delivery_fee?: number;
  urgent_delivery_fee?: number;
  promo_discount?: number;
  promo_delivery_discount?: number;
  order_items: CreateOrderItemData[];
  // Address snapshot fields (stored at time of order creation)
  delivery_address_name?: string;
  delivery_address_full?: string;
  delivery_address_phone?: string;
  delivery_address_pincode?: string;
  delivery_address_latitude?: number;
  delivery_address_longitude?: number;
  // Razorpay fields (optional, only for card payments)
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

export interface CreateOrderItemData {
  product_id: string;
  product_name: string;
  product_price: number;
  admin_price?: number | null;
  quantity: number;
  total_price: number;
  total_price_admin?: number | null;
  selected_size?: string | null;
  selected_color?: string | null;
  selected_variant?: any | null;
}

export interface CheckoutSummary {
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total_amount: number;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: string;
  location?: string;
  description?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  order_id: string;
  merchant_id: string;
  invoice_number: string;
  invoice_amount: number;
  status: "pending" | "paid" | "overdue";
  due_date: string;
  payment_date?: string;
  created_at: string;
  updated_at: string;
  order?: Order;
}
