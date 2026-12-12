import { OrderItem } from "../types/orders";

// Partial type for order items that might not have all fields
type PartialOrderItem = Pick<
  OrderItem,
  | "product_price"
  | "admin_price"
  | "quantity"
  | "total_price"
  | "total_price_admin"
>;

/**
 * Get the display price for an order item based on user role
 * @param item - The order item (can be partial)
 * @param isCustomer - Whether the current user is a customer
 * @returns The price to display (admin_price for customers, product_price for merchants)
 */
export function getOrderItemPrice(
  item: PartialOrderItem,
  isCustomer: boolean
): number {
  if (isCustomer) {
    // For customers, show admin_price (fallback to product_price if admin_price is not set)
    return item.admin_price ?? item.product_price;
  }
  // For merchants, always show product_price
  return item.product_price;
}

/**
 * Get the display total price for an order item based on user role
 * @param item - The order item (can be partial)
 * @param isCustomer - Whether the current user is a customer
 * @returns The total price to display (total_price_admin for customers, total_price for merchants)
 */
export function getOrderItemTotal(
  item: PartialOrderItem,
  isCustomer: boolean
): number {
  if (isCustomer) {
    // For customers, show total_price_admin (fallback to total_price if not set)
    return item.total_price_admin ?? item.total_price;
  }
  // For merchants, always show total_price
  return item.total_price;
}

/**
 * Calculate the total price for an order item based on user role
 * This is useful when total_price_admin might not be stored but we need to calculate it
 * @param item - The order item (can be partial)
 * @param isCustomer - Whether the current user is a customer
 * @returns The calculated total price
 */
export function calculateOrderItemTotal(
  item: PartialOrderItem,
  isCustomer: boolean
): number {
  const price = getOrderItemPrice(item, isCustomer);
  return price * item.quantity;
}
