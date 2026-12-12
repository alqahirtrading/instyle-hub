import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import {
  CreateOrderData,
  CreateUserAddressData,
  Order,
  UserAddress,
} from "../types/orders";

// Fetch user addresses
export const fetchUserAddresses = createAsyncThunk(
  "orders/fetchUserAddresses",
  async (_, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from("user_addresses")
        .select("*")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Map postal_code to pincode for frontend
      return (data || []).map((address: any) => ({
        ...address,
        pincode: address.postal_code,
      })) as UserAddress[];
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch addresses"
      );
    }
  }
);

// Create user address
export const createUserAddress = createAsyncThunk(
  "orders/createUserAddress",
  async (addressData: CreateUserAddressData, { rejectWithValue }) => {
    try {
      console.log("Creating address with data:", addressData);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      console.log("User authenticated:", user.id);

      // If this is the first address or marked as default, set it as default
      if (addressData.is_default) {
        console.log("Setting as default address");
        // Remove default from other addresses
        await supabase
          .from("user_addresses")
          .update({ is_default: false })
          .eq("user_id", user.id);
      }

      // Prepare the data for insertion
      const insertData = {
        ...addressData,
        user_id: user.id,
        // Map pincode to postal_code for database
        postal_code: addressData.pincode || null,
        // Add empty values for old required columns (no hardcoded city/state/country)
        address_line1: addressData.full_address || "",
        city: null,
        country: null,
      };

      // Remove pincode from insertData since we're using postal_code
      delete (insertData as any).pincode;

      console.log("Inserting address data:", insertData);

      const { data, error } = await supabase
        .from("user_addresses")
        .insert([insertData])
        .select()
        .single();

      if (error) {
        console.error("Supabase error:", error);
        throw error;
      }

      console.log("Address created successfully:", data);
      // Map postal_code to pincode for frontend
      return {
        ...data,
        pincode: (data as any).postal_code,
      } as UserAddress;
    } catch (error) {
      console.error("Error creating address:", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to create address"
      );
    }
  }
);

// Update user address
export const updateUserAddress = createAsyncThunk(
  "orders/updateUserAddress",
  async (
    {
      id,
      addressData,
    }: { id: string; addressData: Partial<CreateUserAddressData> },
    { rejectWithValue }
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // If setting as default, remove default from other addresses
      if (addressData.is_default) {
        await supabase
          .from("user_addresses")
          .update({ is_default: false })
          .eq("user_id", user.id)
          .neq("id", id);
      }

      // Map pincode to postal_code for database
      const updateData: any = { ...addressData };
      if (updateData.pincode !== undefined) {
        updateData.postal_code = updateData.pincode || null;
        delete updateData.pincode;
      }

      const { data, error } = await supabase
        .from("user_addresses")
        .update(updateData)
        .eq("id", id)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) throw error;
      // Map postal_code to pincode for frontend
      return {
        ...data,
        pincode: (data as any).postal_code,
      } as UserAddress;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to update address"
      );
    }
  }
);

// Delete user address
export const deleteUserAddress = createAsyncThunk(
  "orders/deleteUserAddress",
  async (id: string, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { error } = await supabase
        .from("user_addresses")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;
      return id;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to delete address"
      );
    }
  }
);

// Create order
export const createOrder = createAsyncThunk(
  "orders/createOrder",
  async (orderData: CreateOrderData, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      console.log("🚀 [ORDER] Starting order creation process...");
      console.log(
        "📦 [ORDER] Order data received:",
        JSON.stringify(orderData, null, 2)
      );
      console.log("👤 [ORDER] User ID:", user.id);

      // Idempotent recovery: if this Razorpay payment already created an order, return it
      if (orderData.razorpay_payment_id) {
        const { data: existingPaidOrder, error: existingError } = await supabase
          .from("orders")
          .select("*")
          .eq("razorpay_payment_id", orderData.razorpay_payment_id)
          .maybeSingle();

        if (existingError) {
          console.warn(
            "⚠️ [ORDER] Could not check existing Razorpay order:",
            existingError.message,
          );
        } else if (existingPaidOrder) {
          console.log(
            "✅ [ORDER] Order already exists for Razorpay payment:",
            existingPaidOrder.id,
          );
          return existingPaidOrder as Order;
        }
      }

      // First, validate inventory and lock products for update
      const productIds = orderData.order_items.map((item) => item.product_id);
      console.log("Product IDs to validate:", productIds);

      // Get current product quantities and details
      const { data: products, error: productsError } = await supabase
        .from("products")
        .select(
          `
          id, 
          user_id,
          name, 
          description,
          quantity, 
          price,
          sku,
          image_urls,
          brand,
          model,
          material,
          weight,
          weight_unit,
          dimensions,
          specifications,
          care_instructions,
          warranty_period,
          warranty_description,
          condition,
          expiry_date,
          has_variants,
          variants,
          categories(id, name)
        `
        )
        .in("id", productIds);

      console.log(
        "📦 [PRODUCTS] Products fetched:",
        products?.length || 0,
        "products"
      );
      if (productsError) {
        console.error("📦 [PRODUCTS] Products error:", productsError);
      }

      if (productsError) {
        console.error("❌ [PRODUCTS] Error fetching products:", productsError);
        console.error("❌ [PRODUCTS] Error details:", {
          message: productsError.message,
          details: productsError.details,
          hint: productsError.hint,
          code: productsError.code,
        });
        const errorMessage =
          productsError.message ||
          productsError.details ||
          productsError.hint ||
          "Failed to fetch products";
        throw new Error(errorMessage);
      }
      if (!products || products.length !== productIds.length) {
        console.error(
          "Product count mismatch. Expected:",
          productIds.length,
          "Found:",
          products?.length
        );
        throw new Error("Some products not found");
      }

      // Validate inventory and prepare quantity updates
      const quantityUpdates: {
        id: string;
        newQuantity: number;
        name: string;
      }[] = [];
      const insufficientStock: string[] = [];

      for (const orderItem of orderData.order_items) {
        const product = products.find((p) => p.id === orderItem.product_id);
        if (!product) {
          throw new Error(`Product not found: ${orderItem.product_name}`);
        }

        // Check if product has variants and a variant is selected
        const orderItemAny = orderItem as any;
        const selectedVariant = orderItemAny.selected_variant;
        const hasVariants = (product as any).has_variants || false;
        const variants = (product as any).variants || [];

        let availableQuantity: number;
        let variantInfo = "";

        if (hasVariants && selectedVariant?.id) {
          // Find the variant in the product's variants array
          const variant = variants.find(
            (v: any) => v.id === selectedVariant.id
          );
          if (!variant) {
            insufficientStock.push(
              `${product.name} - Variant not found: ${selectedVariant.id}`
            );
            continue;
          }
          availableQuantity = variant.quantity || 0;
          variantInfo = ` (Variant: ${
            selectedVariant.shade || selectedVariant.id
          })`;
        } else {
          // Use product's main quantity
          availableQuantity = product.quantity || 0;
        }

        if (availableQuantity < orderItem.quantity) {
          insufficientStock.push(
            `${product.name}${variantInfo} (Available: ${availableQuantity}, Requested: ${orderItem.quantity})`
          );
        } else {
          quantityUpdates.push({
            id: product.id,
            newQuantity: availableQuantity - orderItem.quantity,
            name: product.name,
          });
        }
      }

      console.log("Inventory validation results:");
      console.log("Quantity updates:", quantityUpdates);
      console.log("Insufficient stock:", insufficientStock);

      // If any products have insufficient stock, reject the order
      if (insufficientStock.length > 0) {
        console.error("Insufficient stock detected:", insufficientStock);
        throw new Error(
          `Insufficient stock for: ${insufficientStock.join(", ")}`
        );
      }

      // Calculate estimated delivery date (2-3 business days)
      const estimatedDeliveryDate = new Date();
      estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 3);

      // Extract merchant_ids from orderData, or collect from products if not provided
      let merchantIds: string[] = orderData.merchant_ids || [];

      // If merchant_ids not provided, collect from products
      if (merchantIds.length === 0) {
        merchantIds = [
          ...new Set(products.map((p) => p.user_id).filter((id) => id)),
        ];
      }

      // Determine product owner ID - use first merchant ID for backward compatibility
      // This is kept for backward compatibility with existing code that references product_owner_id
      const productOwnerId = merchantIds[0];

      if (!productOwnerId || merchantIds.length === 0) {
        console.error(
          "❌ [ORDER] Could not determine merchant IDs from order data or products"
        );
        console.error("❌ [ORDER] Merchant IDs:", merchantIds);
        console.error("❌ [ORDER] Products:", products);
        throw new Error("Could not determine merchant IDs");
      }

      console.log("👨‍💼 [ORDER] Merchant IDs:", merchantIds);
      console.log(
        "👨‍💼 [ORDER] Product owner ID (first merchant):",
        productOwnerId
      );

      console.log("Creating order with data:", {
        user_id: user.id,
        product_owner_id: productOwnerId,
        merchant_ids: merchantIds,
        payment_method: orderData.payment_method,
        subtotal: orderData.subtotal,
        delivery_fee: orderData.delivery_fee,
        discount: orderData.discount,
        total_amount: orderData.total_amount,
        delivery_address_id: orderData.delivery_address_id,
        estimated_delivery_date: estimatedDeliveryDate
          .toISOString()
          .split("T")[0],
        notes: orderData.notes,
        payment_status:
          orderData.payment_method === "cash_on_delivery"
            ? "pending"
            : orderData.razorpay_payment_id
              ? "paid"
              : "pending",
      });

      // Create order
      // Note: order_number is NOT set here - it's auto-generated by database trigger
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert([
          {
            user_id: user.id,
            product_owner_id: productOwnerId, // Kept for backward compatibility
            merchant_ids: merchantIds, // Array of all merchant IDs
            status: "pending", // Set status to pending by default
            payment_method: orderData.payment_method,
            // order_number is auto-generated by database trigger - do NOT set it here
            subtotal: orderData.subtotal,
            delivery_fee: orderData.delivery_fee,
            discount: orderData.discount,
            total_amount: orderData.total_amount,
            // Price breakdown fields
            platform_fee: orderData.platform_fee ?? 0,
            base_delivery_fee: orderData.base_delivery_fee ?? 0,
            urgent_delivery_fee: orderData.urgent_delivery_fee ?? 0,
            promo_discount: orderData.promo_discount ?? 0,
            promo_delivery_discount: orderData.promo_delivery_discount ?? 0,
            delivery_address_id: orderData.delivery_address_id,
            // Address snapshot fields (store address at time of order creation)
            delivery_address_name: orderData.delivery_address_name || null,
            delivery_address_full: orderData.delivery_address_full || null,
            delivery_address_phone: orderData.delivery_address_phone || null,
            delivery_address_pincode:
              orderData.delivery_address_pincode || null,
            delivery_address_latitude:
              orderData.delivery_address_latitude || null,
            delivery_address_longitude:
              orderData.delivery_address_longitude || null,
            estimated_delivery_date: estimatedDeliveryDate
              .toISOString()
              .split("T")[0],
            notes: orderData.notes,
            promo_code_id: orderData.promo_code_id,
            payment_status:
              orderData.payment_method === "cash_on_delivery"
                ? "pending"
                : orderData.razorpay_payment_id
                ? "paid"
                : "pending",
            // Set payment_date for card payments that are immediately paid
            payment_date:
              orderData.payment_method === "card" &&
              orderData.razorpay_payment_id
                ? new Date().toISOString()
                : null,
            // Razorpay fields (if provided)
            razorpay_order_id: orderData.razorpay_order_id || null,
            razorpay_payment_id: orderData.razorpay_payment_id || null,
            razorpay_signature: orderData.razorpay_signature || null,
            // Tracking information
            current_location: "",
            // current_latitude: ,
            // current_longitude: 55.2708,
            // Delivery person will be assigned by admin
            delivery_person_name: null,
            delivery_person_phone: null,
          },
        ])
        .select()
        .single();

      console.log("💾 [ORDER] Order creation result:", {
        orderId: order?.id,
        orderNumber: order?.order_number || order?.order_id,
        hasError: !!orderError,
      });

      if (orderError) {
        console.error("❌ [ORDER] Error creating order:", orderError);
        console.error("❌ [ORDER] Error details:", {
          message: orderError.message,
          details: orderError.details,
          hint: orderError.hint,
          code: orderError.code,
        });

        // Handle duplicate order_number error specifically (code 23505 = unique_violation)
        if (
          orderError.code === "23505" ||
          orderError.message?.includes("duplicate key") ||
          orderError.message?.includes("order_number")
        ) {
          console.error(
            "❌ [ORDER] Duplicate order_number detected - database trigger race condition"
          );
          throw new Error(
            "Order creation failed due to a duplicate order number. Please try again."
          );
        }

        const errorMessage =
          orderError.message ||
          orderError.details ||
          orderError.hint ||
          "Failed to create order in database";
        throw new Error(errorMessage);
      }

      // Send notification to every merchant on the order
      try {
        const { orderNotificationService } = await import(
          "../services/orderNotificationService"
        );
        const orderNumber = order.order_id || order.order_number;
        for (const merchantId of merchantIds) {
          await orderNotificationService.notifyMerchantNewOrder(merchantId, {
            orderId: order.id,
            orderNumber,
            totalAmount: order.total_amount,
            customerId: user.id,
            merchantId,
          });
        }
      } catch (notificationError) {
        console.error(
          "Failed to send merchant notification:",
          notificationError
        );
        // Don't throw error for notification failure
      }

      console.log("✅ [ORDER] Order created successfully:", {
        id: order.id,
        orderNumber: order.order_number || order.order_id,
        totalAmount: order.total_amount,
      });

      // Create order items with enhanced product details
      const orderItems = orderData.order_items.map((item) => {
        // Find the product to get additional details
        const product = products.find((p) => p.id === item.product_id);

        return {
          order_id: order.id,
          product_id: item.product_id,
          product_name: item.product_name,
          product_description: product?.description || null,
          product_price: item.product_price,
          admin_price: item.admin_price ?? null,
          quantity: item.quantity,
          total_price: item.total_price,
          total_price_admin: item.total_price_admin ?? null,
          sku: product?.sku || null,
          // Enhanced product details
          product_image_urls: product?.image_urls || [],
          product_category_name: product?.categories?.[0]?.name || null,
          product_brand: product?.brand || null,
          product_model: product?.model || null,
          product_material: product?.material || null,
          product_weight: product?.weight || null,
          product_weight_unit: product?.weight_unit || null,
          product_dimensions: product?.dimensions || {},
          product_specifications: product?.specifications || {},
          product_care_instructions: product?.care_instructions || null,
          product_warranty_period: product?.warranty_period || null,
          product_warranty_description: product?.warranty_description || null,
          product_condition: product?.condition || null,
          product_expiry_date: product?.expiry_date || null,
          // Product variant information (if available)
          selected_size: (item as any).selected_size || null,
          selected_color: (item as any).selected_color || null,
          selected_variant: (item as any).selected_variant || {},
          // Order management fields
          item_status: "ordered",
          item_notes: null,
        };
      });

      console.log(
        "📝 [ORDER_ITEMS] Creating order items with product details:",
        {
          count: orderItems.length,
          sampleItem: orderItems[0]
            ? {
                product_name: orderItems[0].product_name,
                product_description: orderItems[0].product_description
                  ? "present"
                  : "missing",
                product_image_urls:
                  orderItems[0].product_image_urls?.length || 0,
                product_category_name:
                  orderItems[0].product_category_name || "missing",
                product_brand: orderItems[0].product_brand || "missing",
                has_dimensions: !!orderItems[0].product_dimensions,
                has_specifications: !!orderItems[0].product_specifications,
              }
            : null,
        }
      );

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(orderItems);

      console.log("📝 [ORDER_ITEMS] Order items creation result:", {
        itemsError: itemsError ? itemsError.message : null,
        itemsCount: orderItems.length,
        success: !itemsError,
      });
      if (!itemsError) {
        console.log("✅ [ORDER_ITEMS] Order items created successfully");
      }

      if (itemsError) {
        console.error(
          "❌ [ORDER_ITEMS] Error creating order items:",
          itemsError
        );
        console.error("❌ [ORDER_ITEMS] Error details:", {
          message: itemsError.message,
          details: itemsError.details,
          hint: itemsError.hint,
          code: itemsError.code,
        });
        const errorMessage =
          itemsError.message ||
          itemsError.details ||
          itemsError.hint ||
          "Failed to create order items";
        throw new Error(errorMessage);
      }

      // Update product quantities and variant quantities (reduce inventory) using database function
      console.log("Updating product quantities and variant quantities...");
      for (const orderItem of orderData.order_items) {
        try {
          // Extract variant information from the order item
          const variantInfo = orderItem as any;
          const selectedVariant = variantInfo.selected_variant;
          const variantId = selectedVariant?.id || null;
          const selectedSize = variantInfo.selected_size || null;
          const selectedColor = variantInfo.selected_color || null;

          // Find the product to check if it has variants
          const product = products.find((p) => p.id === orderItem.product_id);
          const hasVariants = (product as any)?.has_variants || false;

          console.log(
            `🔄 [INVENTORY] Updating quantities for product ${orderItem.product_id}:`,
            {
              productName: orderItem.product_name,
              hasVariants,
              variantId,
              selectedVariant: selectedVariant
                ? JSON.stringify(selectedVariant)
                : null,
              selectedSize,
              selectedColor,
              quantity: orderItem.quantity,
            }
          );

          // If product has variants and a variant is selected, update variant quantity
          if (hasVariants && variantId) {
            const { data: updateResult, error: updateError } =
              await supabase.rpc(
                "decrement_product_and_variant_quantities_for_order",
                {
                  product_id_param: orderItem.product_id,
                  quantity_to_subtract: orderItem.quantity,
                  variant_id_param: variantId,
                  selected_size_param: selectedSize,
                  selected_color_param: selectedColor,
                }
              );

            if (updateError) {
              console.error(
                `❌ [INVENTORY] Failed to update variant quantity for product ${orderItem.product_id}:`,
                updateError
              );
              // Order + items already saved; do not fail the paid order after charge
              console.warn(
                "⚠️ [INVENTORY] Continuing despite inventory update failure (order already created)",
              );
            } else {
              console.log(
                `✅ [INVENTORY] Successfully updated variant quantity for product ${orderItem.product_id}, variant ${variantId}`
              );
            }
          } else if (!hasVariants) {
            // Product doesn't have variants, update main quantity
            const { data: updateResult, error: updateError } =
              await supabase.rpc(
                "decrement_product_and_variant_quantities_for_order",
                {
                  product_id_param: orderItem.product_id,
                  quantity_to_subtract: orderItem.quantity,
                  variant_id_param: null,
                  selected_size_param: null,
                  selected_color_param: null,
                }
              );

            if (updateError) {
              console.error(
                `❌ [INVENTORY] Failed to update quantity for product ${orderItem.product_id}:`,
                updateError
              );
              console.warn(
                "⚠️ [INVENTORY] Continuing despite inventory update failure (order already created)",
              );
            } else {
              console.log(
                `✅ [INVENTORY] Successfully updated quantity for product ${orderItem.product_id}`
              );
            }
          } else {
            console.warn(
              `⚠️ [INVENTORY] Product ${orderItem.product_id} has variants but no variant selected`
            );
            // Still try to update using the database function
            const { data: updateResult, error: updateError } =
              await supabase.rpc(
                "decrement_product_and_variant_quantities_for_order",
                {
                  product_id_param: orderItem.product_id,
                  quantity_to_subtract: orderItem.quantity,
                  variant_id_param: variantId,
                  selected_size_param: selectedSize,
                  selected_color_param: selectedColor,
                }
              );

            if (updateError) {
              console.error(
                `❌ [INVENTORY] Failed to update quantity:`,
                updateError
              );
              console.warn(
                "⚠️ [INVENTORY] Continuing despite inventory update failure (order already created)",
              );
            }
          }
        } catch (error) {
          console.error(
            `❌ [INVENTORY] Error updating quantity for product ${orderItem.product_id}:`,
            error
          );
          // Order + items already exist — never fail paid checkout on inventory alone
          console.warn(
            "⚠️ [INVENTORY] Continuing despite inventory error (order already created)",
          );
        }
      }

      return order as Order;
    } catch (error) {
      console.error("❌ [ORDER_CREATION] Detailed error caught:", error);
      console.error("❌ [ORDER_CREATION] Error type:", typeof error);
      console.error(
        "❌ [ORDER_CREATION] Error message:",
        error instanceof Error ? error.message : error
      );

      // Extract more details from Supabase errors
      if (error && typeof error === "object" && "message" in error) {
        console.error("❌ [ORDER_CREATION] Error object details:", {
          message: (error as any).message,
          details: (error as any).details,
          hint: (error as any).hint,
          code: (error as any).code,
        });
      }

      console.error(
        "❌ [ORDER_CREATION] Error stack:",
        error instanceof Error ? error.stack : "No stack trace"
      );

      // Provide more specific error message
      let errorMessage = "Failed to create order";
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (error && typeof error === "object" && "message" in error) {
        errorMessage =
          (error as any).message || (error as any).details || errorMessage;
      }

      return rejectWithValue(errorMessage);
    }
  }
);

export type UpdateOrderPaymentPayload = {
  orderId: string;
  paymentStatus: "paid" | "failed" | "pending";
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  razorpay_signature?: string | null;
  payment_date?: string | null;
};

/** Mark an existing order's Razorpay payment as paid / failed / pending */
export const updateOrderPayment = createAsyncThunk(
  "orders/updateOrderPayment",
  async (payload: UpdateOrderPaymentPayload, { rejectWithValue }) => {
    try {
      const {
        orderId,
        paymentStatus,
        razorpay_order_id = null,
        razorpay_payment_id = null,
        razorpay_signature = null,
        payment_date = null,
      } = payload;

      if (!orderId) {
        throw new Error("Order ID is required");
      }

      const updateData: Record<string, unknown> = {
        payment_status: paymentStatus,
        updated_at: new Date().toISOString(),
      };

      if (paymentStatus === "paid") {
        updateData.payment_date = payment_date || new Date().toISOString();
        updateData.payment_method = "card";
      }

      if (razorpay_order_id) updateData.razorpay_order_id = razorpay_order_id;
      if (razorpay_payment_id) {
        updateData.razorpay_payment_id = razorpay_payment_id;
      }
      if (razorpay_signature) updateData.razorpay_signature = razorpay_signature;

      const { data, error } = await supabase
        .from("orders")
        .update(updateData)
        .eq("id", orderId)
        .select()
        .single();

      if (error) {
        console.error("❌ [ORDER] Failed to update payment status:", error);
        throw new Error(error.message || "Failed to update payment status");
      }

      return data as Order;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update payment status";
      return rejectWithValue(message);
    }
  },
);

// Fetch user orders
export const fetchUserOrders = createAsyncThunk(
  "orders/fetchUserOrders",
  async (_, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        console.log("User not authenticated yet, returning empty orders");
        return [] as Order[];
      }

      console.log("Fetching orders for user:", user.id);

      // First, let's check what orders exist in the database at all
      const { data: allOrders, error: allOrdersError } = await supabase
        .from("orders")
        .select("id, user_id, order_number, status, created_at")
        .limit(10);

      console.log("All orders in database:", allOrders);
      console.log("All orders error:", allOrdersError);

      // If no orders exist for this user, create a test order
      if (!allOrders || allOrders.length === 0) {
        console.log("No orders found in database, creating test order...");

        const testOrder = {
          user_id: user.id,
          product_owner_id: user.id, // Same as user for test
          order_number: `TEST-${Date.now()}`,
          status: "assigning_delivery",
          payment_method: "cash_on_delivery",
          payment_status: "pending",
          subtotal: 100.0,
          delivery_fee: 10.0,
          discount: 0.0,
          total_amount: 110.0,
          notes: "Test order for debugging",
        };

        const { data: newOrder, error: createError } = await supabase
          .from("orders")
          .insert([testOrder])
          .select()
          .single();

        if (createError) {
          console.error("Error creating test order:", createError);
        } else {
          console.log("Test order created:", newOrder);
        }
      }

      // Fetch orders where the user is the customer (user_id)
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select(
          `
          *,
          order_items(*),
          order_status_history(*)
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      console.log("Orders query result:", { orders, ordersError });
      console.log("Number of orders found:", orders?.length || 0);

      if (ordersError) throw ordersError;

      // Then, fetch addresses for the orders
      const addressIds =
        orders?.map((order) => order.delivery_address_id).filter((id) => id) ||
        [];

      let addresses: any[] = [];
      if (addressIds.length > 0) {
        const { data: addressesData, error: addressesError } = await supabase
          .from("user_addresses")
          .select("*")
          .in("id", addressIds);

        if (addressesError) {
          console.warn("Error fetching addresses:", addressesError);
        } else {
          // Map postal_code to pincode for frontend
          addresses = (addressesData || []).map((address: any) => ({
            ...address,
            pincode: address.postal_code,
          }));
        }
      }

      // Combine orders with their addresses and sort status history by created_at
      const ordersWithAddresses =
        orders?.map((order: any) => ({
          ...order,
          delivery_address:
            addresses.find((addr) => addr.id === order.delivery_address_id) ||
            null,
          status_history: order.order_status_history
            ? (order.order_status_history as any[]).sort(
                (a, b) =>
                  new Date(a.created_at).getTime() -
                  new Date(b.created_at).getTime()
              )
            : [],
        })) || [];

      console.log("Final orders with addresses:", ordersWithAddresses);
      console.log("Returning orders count:", ordersWithAddresses.length);

      return ordersWithAddresses as Order[];
    } catch (error) {
      console.error("error- - - -", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch orders"
      );
    }
  }
);

// Fetch user orders with pagination (used by My Orders list with infinite scroll)
export const fetchUserOrdersPaginated = createAsyncThunk(
  "orders/fetchUserOrdersPaginated",
  async (
    {
      page = 1,
      pageSize = 10,
    }: {
      page?: number;
      pageSize?: number;
    },
    { rejectWithValue }
  ) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        console.log("User not authenticated yet, returning empty orders");
        return {
          orders: [] as Order[],
          page: 1,
          hasMore: false,
        };
      }

      console.log(
        "Fetching paginated orders for user:",
        user.id,
        "page:",
        page,
        "pageSize:",
        pageSize
      );

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      // Fetch paginated orders where the user is the customer (user_id)
      const {
        data: orders,
        error: ordersError,
        count,
      } = await supabase
        .from("orders")
        .select(
          `
          *,
          order_items(*),
          order_status_history(*)
        `,
          { count: "exact" }
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      console.log("Paginated orders query result:", {
        orders,
        ordersError,
        count,
      });

      if (ordersError) throw ordersError;

      // Then, fetch addresses for the orders
      const addressIds =
        orders?.map((order) => order.delivery_address_id).filter((id) => id) ||
        [];

      let addresses: any[] = [];
      if (addressIds.length > 0) {
        const { data: addressesData, error: addressesError } = await supabase
          .from("user_addresses")
          .select("*")
          .in("id", addressIds);

        if (addressesError) {
          console.warn("Error fetching addresses:", addressesError);
        } else {
          // Map postal_code to pincode for frontend
          addresses = (addressesData || []).map((address: any) => ({
            ...address,
            pincode: address.postal_code,
          }));
        }
      }

      // Combine orders with their addresses and sort status history by created_at
      const ordersWithAddresses =
        orders?.map((order: any) => ({
          ...order,
          delivery_address:
            addresses.find((addr) => addr.id === order.delivery_address_id) ||
            null,
          status_history: order.order_status_history
            ? (order.order_status_history as any[]).sort(
                (a, b) =>
                  new Date(a.created_at).getTime() -
                  new Date(b.created_at).getTime()
              )
            : [],
        })) || [];

      // Fetch approved refund requests for these orders
      const orderIds = orders?.map((o) => o.id).filter(Boolean) || [];
      let refundRequestsMap = new Map<string, any>();
      if (orderIds.length > 0) {
        const { data: refundsData, error: refundsError } = await supabase
          .from("refund_requests")
          .select(
            `
            *,
            refund_request_items(*)
          `
          )
          .in("order_id", orderIds)
          .eq("status", "approved");

        if (refundsError) {
          console.warn("Error fetching refund requests:", refundsError);
        } else if (refundsData) {
          refundsData.forEach((refund: any) => {
            refundRequestsMap.set(refund.order_id, refund);
          });
        }
      }

      const ordersWithRefunds = ordersWithAddresses.map((order: any) => ({
        ...order,
        refund_request: refundRequestsMap.get(order.id) || undefined,
      }));

      console.log("Final paginated orders with addresses:", ordersWithRefunds);
      console.log(
        "Returning paginated orders count:",
        ordersWithRefunds.length
      );

      const totalCount = count || 0;
      const hasMore = page * pageSize < totalCount;

      return {
        orders: ordersWithRefunds as Order[],
        page,
        hasMore,
      };
    } catch (error: any) {
      console.error("error (paginated orders) - - - -", error);

      // Handle different error formats
      let errorMessage = "Failed to fetch orders (paginated)";

      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (error && typeof error === "object") {
        // Handle Supabase error objects
        if (error.message) {
          // Check if message is a stringified JSON
          if (
            typeof error.message === "string" &&
            error.message.startsWith("{")
          ) {
            try {
              const parsed = JSON.parse(error.message);
              errorMessage = parsed.message || parsed.error || error.message;
            } catch {
              // If parsing fails, use the message as-is but clean it up
              errorMessage =
                error.message.replace(/^\{?"?/, "").replace(/"?\}$/, "") ||
                "Failed to fetch orders (paginated)";
            }
          } else {
            errorMessage = error.message;
          }
        } else if (error.error) {
          errorMessage =
            typeof error.error === "string"
              ? error.error
              : JSON.stringify(error.error);
        } else {
          errorMessage = JSON.stringify(error);
        }
      } else if (typeof error === "string") {
        errorMessage = error;
      }

      // Clean up the error message if it's still malformed
      if (errorMessage) {
        // Check for malformed JSON patterns
        if (
          (errorMessage.includes('{"') && errorMessage.length < 50) ||
          errorMessage === '{"' ||
          errorMessage.startsWith('{"message": "{"') ||
          errorMessage.match(/^\{"message":\s*"\{"/)
        ) {
          errorMessage = "Failed to fetch orders (paginated)";
        }
        // Remove any remaining JSON artifacts
        errorMessage = errorMessage
          .replace(/^\{?"?message"?:\s*"?/, "")
          .replace(/^\{?"?/, "")
          .replace(/"?\}$/, "")
          .trim();

        // If after cleanup it's empty or still malformed, use default
        if (!errorMessage || errorMessage.length < 3 || errorMessage === '{"') {
          errorMessage = "Failed to fetch orders (paginated)";
        }
      }

      return rejectWithValue(errorMessage);
    }
  }
);

// Cancel order and restore product quantities
export const cancelOrder = createAsyncThunk(
  "orders/cancelOrder",
  async (orderId: string, { rejectWithValue }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Get order and its items
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select(
          `
          *,
          order_items(*)
        `
        )
        .eq("id", orderId)
        .eq("user_id", user.id)
        .single();

      if (orderError) throw orderError;
      if (!order) throw new Error("Order not found");

      // Check if order can be cancelled (pending, ongoing, packing, picked, or assigning_delivery orders)
      if (
        ![
          "pending",
          "ongoing",
          "packing",
          "picked",
          "assigning_delivery",
        ].includes(order.status)
      ) {
        throw new Error("Order cannot be cancelled at this stage");
      }

      // Update order status to cancelled
      const { error: updateOrderError } = await supabase
        .from("orders")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .eq("user_id", user.id);

      if (updateOrderError) throw updateOrderError;

      // Restore product quantities and variant quantities
      for (const item of order.order_items) {
        try {
          // Extract variant information from the order item
          const variantId = item.selected_variant?.id || null;
          const selectedSize = item.selected_size || null;
          const selectedColor = item.selected_color || null;

          console.log(
            `Restoring quantities for product ${item.product_id} with variant info:`,
            {
              variantId,
              selectedSize,
              selectedColor,
              quantity: item.quantity,
            }
          );

          // Use the new function to restore both product and variant quantities
          const { data: updateResult, error: updateError } = await supabase.rpc(
            "restore_product_and_variant_quantities_for_cancelled_order",
            {
              product_id_param: item.product_id,
              quantity_to_restore: item.quantity,
              variant_id_param: variantId,
              selected_size_param: selectedSize,
              selected_color_param: selectedColor,
            }
          );

          if (updateError) {
            console.error(
              `Failed to restore quantity for product ${item.product_id}:`,
              updateError
            );
          } else {
            console.log(
              `Successfully restored quantity and variant quantities for product ${item.product_id}`
            );
          }
        } catch (error) {
          console.error(
            `Error restoring quantity for product ${item.product_id}:`,
            error
          );
        }
      }

      try {
        const { orderNotificationService } = await import(
          "../services/orderNotificationService"
        );
        const merchantIds = [
          ...new Set(
            [order.product_owner_id, ...(order.merchant_ids || [])].filter(
              Boolean
            )
          ),
        ];
        for (const merchantId of merchantIds) {
          await orderNotificationService.notifyMerchantOrderCancelled(
            merchantId,
            {
              orderId: order.id,
              orderNumber: order.order_id || order.order_number,
              totalAmount: order.total_amount,
              customerId: user.id,
              merchantId,
              status: "cancelled",
            }
          );
        }
      } catch (notificationError) {
        console.error(
          "Failed to notify merchants about cancellation:",
          notificationError
        );
      }

      return orderId;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to cancel order"
      );
    }
  }
);
