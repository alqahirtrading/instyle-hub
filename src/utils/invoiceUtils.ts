/**
 * Calculate days since order completion
 * @param completedAt - Timestamp when order was completed
 * @returns Number of days since completion (0 if not completed)
 */
export const getDaysSinceCompletion = (
  completedAt: string | null | undefined
): number => {
  if (!completedAt) return 0;

  const completedDate = new Date(completedAt);
  const now = new Date();
  const daysSinceCompletion =
    (now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24);

  return Math.max(0, Math.floor(daysSinceCompletion));
};

/**
 * Calculate days since invoice creation
 * @param createdAt - Timestamp when invoice was created
 * @returns Number of days since invoice creation
 */
export const getDaysSinceInvoiceCreation = (
  createdAt: string | null | undefined
): number => {
  if (!createdAt) return 0;

  const createdDate = new Date(createdAt);
  const now = new Date();
  const daysSinceCreation =
    (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24);

  return Math.max(0, Math.floor(daysSinceCreation));
};

/**
 * Check if invoice is overdue (15+ days since creation and status is pending)
 * @param invoice - Invoice object with created_at and status
 * @returns true if invoice is overdue, false otherwise
 */
export const isInvoiceOverdue = (invoice: {
  created_at: string;
  status: string;
}): boolean => {
  const daysSinceCreation = getDaysSinceInvoiceCreation(invoice.created_at);
  return invoice.status === "pending" && daysSinceCreation >= 15;
};

/**
 * Filter invoices to only include those belonging to a specific merchant
 * @param invoices - Array of invoices to filter
 * @param merchantId - ID of the merchant to filter by
 * @returns Array of invoices belonging to the merchant
 */
export const filterInvoicesByMerchant = <T extends { merchant_id: string }>(
  invoices: T[],
  merchantId: string
): T[] => {
  if (!merchantId) return [];
  return invoices.filter((invoice) => invoice.merchant_id === merchantId);
};
