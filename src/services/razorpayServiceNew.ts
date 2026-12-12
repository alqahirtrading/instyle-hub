import RazorpayCheckout from "react-native-razorpay";
import { RAZORPAY_KEY_ID } from "../../constants/ApiUtills";
import supabase from "../../constants/supabase";

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}

export interface RazorpayPaymentResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayError {
  code: string;
  description: string;
  source: string;
  step: string;
  reason: string;
}

export interface PaymentOptions {
  amount: number;
  currency?: string;
  order_id?: string;
  name?: string;
  description?: string;
  prefill?: {
    email?: string;
    contact?: string;
    name?: string;
  };
  theme?: {
    color?: string;
  };
}

class RazorpayService {
  private readonly keyId: string;
  private readonly currency: string = "INR";

  constructor() {
    this.keyId = RAZORPAY_KEY_ID;
  }

  /**
   * Create a Razorpay order on the backend
   */
  async createRazorpayOrder(
    amount: number,
    receipt: string
  ): Promise<RazorpayOrderResponse> {
    try {
      console.log("🔄 [RAZORPAY] Creating order on backend...", {
        amount,
        receipt,
      });

      const { data, error } = await supabase.functions.invoke("smart-worker", {
        body: {
          action: "create-order",
          amount: amount * 100, // Convert to paise
          currency: this.currency,
          receipt: receipt,
        },
      });

      if (error) {
        console.error("❌ [RAZORPAY] Error creating order:", error);
        throw new Error(`Failed to create Razorpay order: ${error.message}`);
      }

      if (!data || !data.id) {
        throw new Error("Invalid response from Razorpay order creation");
      }

      console.log("✅ [RAZORPAY] Order created successfully:", data);
      return data as RazorpayOrderResponse;
    } catch (error) {
      console.error("❌ [RAZORPAY] Error in createRazorpayOrder:", error);
      throw error;
    }
  }

  /**
   * Open Razorpay checkout with minimal configuration to avoid webview issues
   */
  async openRazorpayCheckout(
    options: PaymentOptions
  ): Promise<RazorpayPaymentResponse> {
    try {
      console.log("🔄 [RAZORPAY] Opening checkout with options:", options);

      // Minimal configuration to avoid webview issues
      const paymentOptions = {
        key: this.keyId,
        amount: options.amount,
        currency: options.currency || this.currency,
        order_id: options.order_id,
        name: options.name || "InStyle Hub",
        description: options.description || "Payment for your order",
        prefill: {
          email: options.prefill?.email || "",
          contact: options.prefill?.contact || "",
          name: options.prefill?.name || "",
        },
        theme: {
          color: options.theme?.color || "#007AFF",
        },
        // Remove all problematic options
        timeout: 300,
      };

      console.log("🔄 [RAZORPAY] Payment options prepared:", paymentOptions);

      const paymentResponse = await RazorpayCheckout.open(paymentOptions);

      console.log("✅ [RAZORPAY] Payment successful:", paymentResponse);
      return paymentResponse as RazorpayPaymentResponse;
    } catch (error) {
      console.error("❌ [RAZORPAY] Payment failed:", error);

      // Handle different types of errors
      if (error && typeof error === "object" && "code" in error) {
        const razorpayError = error as RazorpayError;

        // User cancelled payment
        if (
          razorpayError.code === "BAD_REQUEST_ERROR" &&
          razorpayError.description === "User cancelled the payment"
        ) {
          throw new Error("Payment was cancelled by user");
        }

        // Network error
        if (razorpayError.code === "NETWORK_ERROR") {
          throw new Error(
            "Network error. Please check your internet connection and try again."
          );
        }

        // Generic Razorpay error
        throw new Error(
          razorpayError.description || "Payment failed. Please try again."
        );
      }

      // Generic error
      throw new Error("Payment failed. Please try again.");
    }
  }

  /**
   * Verify payment signature on the backend
   */
  async verifyPaymentSignature(
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string
  ): Promise<boolean> {
    try {
      console.log("🔄 [RAZORPAY] Verifying payment signature...", {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: razorpaySignature.substring(0, 10) + "...",
      });

      const { data, error } = await supabase.functions.invoke("smart-worker", {
        body: {
          action: "verify-payment",
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
        },
      });

      if (error) {
        console.error("❌ [RAZORPAY] Error verifying payment:", error);
        return false;
      }

      const isValid = data?.isValid === true;
      console.log("✅ [RAZORPAY] Payment verification result:", isValid);
      return isValid;
    } catch (error) {
      console.error("❌ [RAZORPAY] Error in verifyPaymentSignature:", error);
      return false;
    }
  }

  /**
   * Complete payment flow: Create order, process payment, and verify
   */
  async processPayment(
    amount: number,
    receipt: string,
    customerDetails?: {
      name?: string;
      email?: string;
      contact?: string;
    }
  ): Promise<RazorpayPaymentResponse> {
    try {
      console.log("🚀 [RAZORPAY] Starting complete payment flow...", {
        amount,
        receipt,
      });

      // Step 1: Create Razorpay order
      const order = await this.createRazorpayOrder(amount, receipt);
      console.log("✅ [RAZORPAY] Step 1 completed: Order created");

      // Step 2: Open checkout and process payment
      const paymentResponse = await this.openRazorpayCheckout({
        amount: amount * 100, // Convert to paise
        order_id: order.id,
        name: "InStyle Hub",
        description: `Payment for order ${receipt}`,
        prefill: customerDetails,
      });
      console.log("✅ [RAZORPAY] Step 2 completed: Payment processed");

      // Step 3: Verify payment signature
      const isValid = await this.verifyPaymentSignature(
        paymentResponse.razorpay_order_id,
        paymentResponse.razorpay_payment_id,
        paymentResponse.razorpay_signature
      );

      if (!isValid) {
        throw new Error("Payment verification failed. Please contact support.");
      }
      console.log("✅ [RAZORPAY] Step 3 completed: Payment verified");

      console.log("🎉 [RAZORPAY] Complete payment flow successful!");
      return paymentResponse;
    } catch (error) {
      console.error("❌ [RAZORPAY] Payment flow failed:", error);
      throw error;
    }
  }

  /**
   * Format amount for display (convert from paise to rupees)
   */
  formatAmount(amountInPaise: number): string {
    return (amountInPaise / 100).toFixed(2);
  }

  /**
   * Convert amount to paise for Razorpay API
   */
  convertToPaise(amountInRupees: number): number {
    return Math.round(amountInRupees * 100);
  }
}

// Export singleton instance
export const razorpayService = new RazorpayService();
export default razorpayService;
