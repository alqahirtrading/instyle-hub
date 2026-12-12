export interface Notification {
  id: string;
  sent_by: string;
  sent_to: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  image_url?: string | null;
  screen_name?: string | null;
  delivered_at?: string | null;
  read: boolean;
  read_at?: string | null;
  created_at: string;
  updated_at: string;
}

export enum NotificationType {
  ORDER_UPDATE = "order_update",
  PAYMENT_SUCCESS = "payment_success",
  PAYMENT_FAILED = "payment_failed",
  ORDER_CANCELLED = "order_cancelled",
  ORDER_DELIVERED = "order_delivered",
  ORDER_SHIPPED = "order_shipped",
  PRODUCT_UPDATE = "product_update",
  PRICE_DROP = "price_drop",
  STOCK_LOW = "stock_low",
  REVIEW_REQUEST = "review_request",
  GENERAL = "general",
  PROMOTION = "promotion",
  SYSTEM = "system",
}

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  sent_to: string;
  sent_by?: string; // optional at callsite; will default to auth user
}

export interface NotificationSubscription {
  id: string;
  channel: string;
  callback: (payload: any) => void;
}

export interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  subscriptions: NotificationSubscription[];
}
