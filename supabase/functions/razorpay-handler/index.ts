import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RazorpayOrderRequest {
  action: "create-order" | "verify-payment" | "webhook";
  amount?: number;
  currency?: string;
  receipt?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}

interface RazorpayPaymentVerification {
  isValid: boolean;
  error?: string;
}

// Get environment variables - using your real test keys
const RAZORPAY_KEY_ID =
  Deno.env.get("RAZORPAY_KEY_ID") || "rzp_live_SMk4Qh2sk9BXhz";
const RAZORPAY_KEY_SECRET =
  Deno.env.get("RAZORPAY_KEY_SECRET") || "lM2M71B2kfubdmNdidj1I7kI";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

// Prefer service role for webhook DB updates; fall back to anon for create-order helpers
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
);

/**
 * Create a Razorpay order
 */
async function createRazorpayOrder(
  amount: number,
  currency: string,
  receipt: string,
): Promise<RazorpayOrderResponse> {
  try {
    console.log("🔄 [RAZORPAY-EDGE] Creating Razorpay order...", {
      amount,
      currency,
      receipt,
    });

    // Make actual API call to Razorpay
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(
          `${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`,
        )}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(amount),
        currency: currency,
        receipt: receipt,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ [RAZORPAY-EDGE] Razorpay API error:", {
        status: response.status,
        statusText: response.statusText,
        error: errorText,
      });
      throw new Error(
        `Razorpay API error: ${response.status} ${response.statusText} - ${errorText}`,
      );
    }

    const orderData = await response.json();
    console.log("✅ [RAZORPAY-EDGE] Order created:", orderData);
    return orderData;
  } catch (error) {
    console.error("❌ [RAZORPAY-EDGE] Error creating order:", error);
    throw error;
  }
}

/**
 * Verify Razorpay payment signature
 */
async function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
): Promise<RazorpayPaymentVerification> {
  try {
    console.log("🔄 [RAZORPAY-EDGE] Verifying payment signature...", {
      razorpayOrderId,
      razorpayPaymentId,
      signature: razorpaySignature.substring(0, 10) + "...", // Log partial signature for security
    });

    // Create the body string for signature verification
    const body = `${razorpayOrderId}|${razorpayPaymentId}`;

    // Use Web Crypto API for HMAC SHA256 signature verification
    const encoder = new TextEncoder();
    const keyData = encoder.encode(RAZORPAY_KEY_SECRET);
    const messageData = encoder.encode(body);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
    const expectedSignature = Array.from(new Uint8Array(signature))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const isValid = expectedSignature === razorpaySignature;

    console.log("✅ [RAZORPAY-EDGE] Verification result:", { isValid });
    return { isValid };
  } catch (error) {
    console.error("❌ [RAZORPAY-EDGE] Error verifying payment:", error);
    return { isValid: false, error: error.message };
  }
}

/**
 * Mark matching Supabase order as paid from a Razorpay payment entity.
 * Looks up by razorpay_order_id first, then razorpay_payment_id.
 */
async function markOrderPaidFromRazorpayPayment(payment: any): Promise<void> {
  const razorpayPaymentId = payment?.id || null;
  const razorpayOrderId = payment?.order_id || null;
  const paymentDate = payment?.created_at
    ? new Date(payment.created_at * 1000).toISOString()
    : new Date().toISOString();

  if (!razorpayPaymentId && !razorpayOrderId) {
    console.warn(
      "⚠️ [RAZORPAY-EDGE] No payment/order id on webhook entity; skip DB update",
    );
    return;
  }

  let orderQuery = supabase.from("orders").select("id, payment_status");
  if (razorpayOrderId) {
    orderQuery = orderQuery.eq("razorpay_order_id", razorpayOrderId);
  } else {
    orderQuery = orderQuery.eq("razorpay_payment_id", razorpayPaymentId);
  }

  const { data: orders, error: findError } = await orderQuery.limit(5);
  if (findError) {
    console.error("❌ [RAZORPAY-EDGE] Error finding order:", findError);
    return;
  }

  if (!orders || orders.length === 0) {
    console.warn(
      "⚠️ [RAZORPAY-EDGE] No order found for Razorpay payment",
      { razorpayPaymentId, razorpayOrderId },
    );
    return;
  }

  for (const order of orders) {
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_date: paymentDate,
        payment_method: "card",
        razorpay_payment_id: razorpayPaymentId,
        razorpay_order_id: razorpayOrderId || undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (updateError) {
      console.error(
        `❌ [RAZORPAY-EDGE] Failed to mark order ${order.id} paid:`,
        updateError,
      );
    } else {
      console.log(
        `✅ [RAZORPAY-EDGE] Order ${order.id} marked paid (was ${order.payment_status})`,
      );
    }
  }
}

/**
 * Handle Razorpay webhooks
 */
async function handleWebhook(
  payload: any,
): Promise<{ success: boolean; message: string }> {
  try {
    console.log("🔄 [RAZORPAY-EDGE] Processing webhook...", payload);

    // Verify webhook signature (in production)
    // const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
    // const signature = request.headers.get('x-razorpay-signature');
    // const isValid = verifyWebhookSignature(payload, signature, webhookSecret);

    // For now, we'll process the webhook without verification
    const { event, payload: eventPayload } = payload;
    const paymentEntity = eventPayload?.payment?.entity;

    switch (event) {
      case "payment.authorized":
        console.log(
          "💰 [RAZORPAY-EDGE] Payment authorized:",
          paymentEntity?.id,
        );
        if (paymentEntity) {
          await markOrderPaidFromRazorpayPayment(paymentEntity);
        }
        break;

      case "payment.captured":
        console.log(
          "✅ [RAZORPAY-EDGE] Payment captured:",
          paymentEntity?.id,
        );
        if (paymentEntity) {
          await markOrderPaidFromRazorpayPayment(paymentEntity);
        }
        break;

      case "payment.failed":
        console.log(
          "❌ [RAZORPAY-EDGE] Payment failed:",
          paymentEntity?.id,
        );
        break;

      default:
        console.log("ℹ️ [RAZORPAY-EDGE] Unhandled webhook event:", event);
    }

    return { success: true, message: "Webhook processed successfully" };
  } catch (error) {
    console.error("❌ [RAZORPAY-EDGE] Error processing webhook:", error);
    return { success: false, message: error.message };
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { action, ...requestData }: RazorpayOrderRequest = await req.json();

    console.log("🚀 [RAZORPAY-EDGE] Request received:", {
      action,
      ...requestData,
    });

    switch (action) {
      case "create-order":
        if (
          !requestData.amount ||
          !requestData.currency ||
          !requestData.receipt
        ) {
          throw new Error("Missing required fields: amount, currency, receipt");
        }

        const order = await createRazorpayOrder(
          requestData.amount,
          requestData.currency,
          requestData.receipt,
        );

        return new Response(JSON.stringify(order), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });

      case "verify-payment":
        if (
          !requestData.razorpay_order_id ||
          !requestData.razorpay_payment_id ||
          !requestData.razorpay_signature
        ) {
          throw new Error(
            "Missing required fields: razorpay_order_id, razorpay_payment_id, razorpay_signature",
          );
        }

        const verification = await verifyPaymentSignature(
          requestData.razorpay_order_id,
          requestData.razorpay_payment_id,
          requestData.razorpay_signature,
        );

        return new Response(JSON.stringify(verification), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });

      case "webhook":
        const webhookResult = await handleWebhook(requestData);

        return new Response(JSON.stringify(webhookResult), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });

      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (error) {
    console.error("❌ [RAZORPAY-EDGE] Error processing request:", error);

    return new Response(
      JSON.stringify({
        error: error.message,
        success: false,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      },
    );
  }
});
