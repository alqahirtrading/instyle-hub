import { OrderItem } from "./orders";

export interface RefundRequest {
  id: string;
  order_id: string; // UUID reference to orders(id)
  order_identifier?: string; // Merchant-prefixed order ID (e.g., "JO001", "AB1234")
  user_id: string;
  status: "pending" | "approved" | "rejected";
  refund_amount: number; // Kept for backward compatibility (customer-facing admin price)
  admin_refund_amount: number; // Total refund amount at customer/admin price (what customer paid)
  merchant_refund_amount: number; // Total refund amount at merchant price (what merchant receives)
  reason: string;
  admin_notes?: string;
  image_urls: string[];
  refund_request_items?: RefundRequestItem[];
  order?: {
    id: string;
    order_number: string;
    order_id: string;
    status: string;
    total_amount: number;
    user_id?: string;
    product_owner_id?: string;
    created_at?: string;
    completed_at?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface RefundRequestItem {
  id: string;
  refund_request_id: string;
  order_item_id: string;
  quantity: number;
  refund_amount: number; // Kept for backward compatibility (customer-facing admin price)
  admin_refund_amount: number; // Refund amount at customer/admin price (what customer paid)
  merchant_refund_amount: number; // Refund amount at merchant price (what merchant receives)
  order_item?: OrderItem;
  created_at: string;
}

export interface CreateRefundRequestData {
  order_id: string;
  order_item_ids: string[];
  quantities: { [order_item_id: string]: number };
  reason: string;
  image_uris: string[];
}

export interface RefundRequestWithItems extends RefundRequest {
  refund_request_items: (RefundRequestItem & {
    order_item: OrderItem;
  })[];
}
