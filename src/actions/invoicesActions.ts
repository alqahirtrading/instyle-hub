import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { Invoice } from "../types/orders";

/** Sum of merchant_refund_amount for refund items belonging to the given merchant */
export function getMerchantRefundAmount(
  refundRequest: {
    refund_request_items?: Array<{
      merchant_refund_amount?: number;
      order_item?: { product?: { user_id?: string } };
    }>;
  } | null | undefined,
  merchantId: string
): number {
  if (!refundRequest?.refund_request_items?.length) return 0;
  return refundRequest.refund_request_items
    .filter((ri) => ri.order_item?.product?.user_id === merchantId)
    .reduce((sum, ri) => sum + (ri.merchant_refund_amount ?? 0), 0);
}

// Fetch all invoices for a merchant with optional filters
export const fetchMerchantInvoices = createAsyncThunk(
  "invoices/fetchMerchantInvoices",
  async (
    filters?: {
      status?: "pending" | "paid" | "overdue" | "all";
      startDate?: string;
      endDate?: string;
      limit?: number;
      offset?: number;
    },
    { rejectWithValue }
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      let query = supabase
        .from("invoices")
        .select(
          `
          *,
          order:orders(
            id,
            order_number,
            order_id,
            status,
            payment_method,
            created_at,
            completed_at,
            refund_request:refund_requests!left(
              admin_refund_amount,
              merchant_refund_amount,
              refund_amount,
              status,
              refund_request_items(
                merchant_refund_amount,
                order_item:order_items(
                  product:products(user_id)
                )
              )
            )
          )
        `
        )
        .eq("merchant_id", user.id);

      // Apply status filter
      if (filters?.status && filters.status !== "all") {
        query = query.eq("status", filters.status);
      }

      // Apply date filters (on created_at)
      if (filters?.startDate) {
        query = query.gte("created_at", filters.startDate);
      }
      if (filters?.endDate) {
        // Set end date to end of day for inclusive filtering
        const endDate = new Date(filters.endDate);
        endDate.setHours(23, 59, 59, 999);
        query = query.lte("created_at", endDate.toISOString());
      }

      // Order by created_at (descending for most recent first)
      if (filters?.status === "paid") {
        query = query.order("payment_date", { ascending: false });
      } else {
        query = query.order("created_at", { ascending: false });
      }

      // Apply pagination
      if (filters?.limit) {
        const from = filters.offset || 0;
        const to = from + filters.limit - 1;
        query = query.range(from, to);
      }

      const { data, error } = await query;

      if (error) throw error;

      return (data || []) as Invoice[];
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch invoices"
      );
    }
  }
);

// Fetch detailed invoice with full order information
export const fetchInvoiceDetails = createAsyncThunk(
  "invoices/fetchInvoiceDetails",
  async (invoiceId: string, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from("invoices")
        .select(
          `
          *,
          order:orders(
            *,
            order_items(*, product:products(user_id)),
            refund_request:refund_requests!left(
              admin_refund_amount,
              merchant_refund_amount,
              refund_amount,
              status
            )
          )
        `
        )
        .eq("id", invoiceId)
        .eq("merchant_id", user.id)
        .single();

      if (error) throw error;
      if (!data) throw new Error("Invoice not found");

      // Filter order_items to only those belonging to the logged-in merchant
      const order = data.order as any;
      const rawItems = order?.order_items ?? [];
      const merchantItems = rawItems
        .filter((item: any) => item.product?.user_id === user.id)
        .map((item: any) => {
          const { product, ...rest } = item;
          return rest;
        });
      if (order) {
        order.order_items = merchantItems;
      }

      return data as Invoice;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch invoice details"
      );
    }
  }
);

// Fetch invoice summary statistics for merchant
export const fetchInvoiceSummary = createAsyncThunk(
  "invoices/fetchInvoiceSummary",
  async (
    filters?: {
      startDate?: string;
      endDate?: string;
    },
    { rejectWithValue }
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Fetch all invoices for summary calculation with order information
      let query = supabase
        .from("invoices")
        .select(
          `
          status,
          invoice_amount,
          due_date,
          payment_date,
          created_at,
          order:orders(
            id,
            status,
            refund_request:refund_requests!left(
              refund_request_items(
                merchant_refund_amount,
                order_item:order_items(
                  product:products(user_id)
                )
              )
            )
          )
        `
        )
        .eq("merchant_id", user.id);

      // Apply date filters (on created_at)
      if (filters?.startDate) {
        query = query.gte("created_at", filters.startDate);
      }
      if (filters?.endDate) {
        // Set end date to end of day for inclusive filtering
        const endDate = new Date(filters.endDate);
        endDate.setHours(23, 59, 59, 999);
        query = query.lte("created_at", endDate.toISOString());
      }

      const { data: invoices, error } = await query;

      if (error) throw error;

      // Calculate summary statistics using same logic as invoice filtering
      const summary = {
        totalPaid: 0,
        totalPending: 0,
        totalOverdue: 0,
        upcomingCount: 0,
        overdueCount: 0,
        paidCount: 0,
        pendingCount: 0,
      };

      const now = new Date();
      now.setHours(0, 0, 0, 0);

      (invoices || []).forEach((invoice: any) => {
        const order = invoice.order;
        const merchantRefundAmount = getMerchantRefundAmount(
          order?.refund_request,
          user.id
        );

        // Exclude only when this merchant's items were refunded
        if (order?.status === "refund_approved" && merchantRefundAmount > 0) {
          return; // Skip refunded invoices in summary
        }

        // Use invoice status to determine if paid (matching UI filter logic)
        if (invoice.status === "paid") {
          summary.totalPaid += parseFloat(invoice.invoice_amount.toString());
          summary.paidCount++;
        } else {
          // Not paid - count as pending and apply overdue/upcoming logic
          const createdDate = new Date(invoice.created_at);
          createdDate.setHours(0, 0, 0, 0);
          const daysSinceCreation = Math.floor(
            (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)
          );

          summary.totalPending += parseFloat(invoice.invoice_amount.toString());
          summary.pendingCount++;

          if (daysSinceCreation >= 15) {
            summary.totalOverdue += parseFloat(
              invoice.invoice_amount.toString()
            );
            summary.overdueCount++;
          } else {
            summary.upcomingCount++;
          }
        }
      });

      return summary;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch invoice summary"
      );
    }
  }
);

// Manually mark invoice as paid (optional, for COD adjustments)
export const markInvoiceAsPaid = createAsyncThunk(
  "invoices/markInvoiceAsPaid",
  async (
    { invoiceId, paymentDate }: { invoiceId: string; paymentDate?: string },
    { rejectWithValue }
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Verify invoice belongs to merchant
      const { data: invoice, error: fetchError } = await supabase
        .from("invoices")
        .select("id, order_id")
        .eq("id", invoiceId)
        .eq("merchant_id", user.id)
        .single();

      if (fetchError || !invoice) {
        throw new Error("Invoice not found or access denied");
      }

      // Update invoice
      const { data, error } = await supabase
        .from("invoices")
        .update({
          status: "paid",
          payment_date: paymentDate || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", invoiceId)
        .select()
        .single();

      if (error) throw error;

      // Also update order payment_date if not set
      await supabase
        .from("orders")
        .update({
          payment_date: paymentDate || new Date().toISOString(),
          payment_status: "paid",
        })
        .eq("id", invoice.order_id)
        .is("payment_date", null);

      return data as Invoice;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to mark invoice as paid"
      );
    }
  }
);
