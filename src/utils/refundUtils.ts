/**
 * Check if an order is eligible for refund (within 7 days of completion)
 * @param completedAt - Timestamp when order was completed
 * @returns true if order is within 7 days of completion, false otherwise
 */
export const isOrderEligibleForRefund = (
  completedAt: string | null | undefined
): boolean => {
  if (!completedAt) return false;

  const completedDate = new Date(completedAt);
  const now = new Date();
  const daysSinceCompletion =
    (now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24);

  return daysSinceCompletion <= 7;
};

/**
 * Calculate days remaining for refund eligibility
 * @param completedAt - Timestamp when order was completed
 * @returns Number of days remaining (0 if expired, 7 if just completed)
 */
export const getDaysRemainingForRefund = (
  completedAt: string | null | undefined
): number => {
  if (!completedAt) return 0;

  const completedDate = new Date(completedAt);
  const now = new Date();
  const daysSinceCompletion =
    (now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24);

  const daysRemaining = 7 - daysSinceCompletion;
  return Math.max(0, Math.ceil(daysRemaining));
};

/**
 * Calculate refund amount for selected items
 * @param orderItems - Array of order items
 * @param selectedItemIds - Array of selected order item IDs
 * @param quantities - Object mapping order_item_id to quantity to refund
 * @param isCustomer - Whether the current user is a customer (uses admin_price if true, product_price if false)
 * @returns Total refund amount
 */
export const calculateRefundAmount = (
  orderItems: any[],
  selectedItemIds: string[],
  quantities: { [order_item_id: string]: number },
  isCustomer: boolean = false
): number => {
  const selectedItems = orderItems.filter((item) =>
    selectedItemIds.includes(item.id)
  );

  let totalRefundAmount = 0;

  for (const item of selectedItems) {
    const quantity = quantities[item.id] || item.quantity;
    // Use admin_price for customers, product_price for merchants
    const itemPrice = isCustomer
      ? item.admin_price ?? item.product_price
      : item.product_price;
    const itemRefundAmount = itemPrice * quantity;
    totalRefundAmount += itemRefundAmount;
  }

  return totalRefundAmount;
};
