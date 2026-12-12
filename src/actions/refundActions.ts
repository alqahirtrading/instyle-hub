import { createAsyncThunk } from "@reduxjs/toolkit";
import * as FileSystem from "expo-file-system/legacy";
import supabase from "../../constants/supabase";
import {
  CreateRefundRequestData,
  RefundRequestWithItems,
} from "../types/refunds";

// Upload refund images to Supabase storage
const uploadRefundImages = async (
  imageUris: string[],
  refundRequestId: string,
  userId: string
): Promise<string[]> => {
  const uploadedUrls: string[] = [];

  for (let i = 0; i < imageUris.length; i++) {
    const uri = imageUris[i];
    try {
      // Skip if already a Supabase URL
      if (uri.startsWith("https://") && uri.includes("supabase.co")) {
        uploadedUrls.push(uri);
        continue;
      }

      // Generate unique filename
      let fileExt = "jpg";
      if (uri.startsWith("file://")) {
        const pathParts = uri.split("/");
        const fileName = pathParts[pathParts.length - 1];
        const extMatch = fileName.match(/\.([^.]+)$/);
        fileExt = extMatch ? extMatch[1].toLowerCase() : "jpg";
      } else if (uri.includes(".")) {
        const uriWithoutQuery = uri.split("?")[0];
        const extMatch = uriWithoutQuery.match(/\.([^.]+)$/);
        fileExt = extMatch ? extMatch[1].toLowerCase() : "jpg";
      }

      // Normalize extension
      if (fileExt === "jpg") fileExt = "jpeg";
      if (!["jpeg", "png", "gif", "webp"].includes(fileExt)) {
        fileExt = "jpeg";
      }

      const randomString = Math.random().toString(36).substring(2, 8);
      const fileName = `${Date.now()}-${randomString}.${fileExt}`;
      const filePath = `refunds/${userId}/${refundRequestId}/${fileName}`;
      const contentType = `image/${fileExt}`;

      // Convert to ArrayBuffer
      let uploadData: any;

      if (uri.startsWith("file://")) {
        const fileInfo = await FileSystem.getInfoAsync(uri);
        if (!fileInfo.exists) {
          throw new Error("File does not exist");
        }
        if (fileInfo.size === 0) {
          throw new Error("File is empty");
        }

        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: "base64" as any,
        });

        if (!base64 || base64.length === 0) {
          throw new Error("Failed to read file as base64");
        }

        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let j = 0; j < binaryString.length; j++) {
          bytes[j] = binaryString.charCodeAt(j);
        }
        uploadData = bytes.buffer;
      } else if (uri.startsWith("data:")) {
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(
            `Failed to fetch data URI: ${response.status} ${response.statusText}`
          );
        }

        const blob = await response.blob();
        if (blob.size === 0) {
          throw new Error("Blob is empty - no image data received");
        }

        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            const base64 = result.includes(",") ? result.split(",")[1] : result;
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        const base64 = await base64Promise;
        if (!base64 || base64.length === 0) {
          throw new Error("Failed to convert blob to base64");
        }

        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let j = 0; j < binaryString.length; j++) {
          bytes[j] = binaryString.charCodeAt(j);
        }
        uploadData = bytes.buffer;
      } else {
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(
            `Failed to fetch image: ${response.status} ${response.statusText}`
          );
        }

        const blob = await response.blob();
        if (blob.size === 0) {
          throw new Error("Blob is empty - no image data received");
        }

        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            const base64 = result.includes(",") ? result.split(",")[1] : result;
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        const base64 = await base64Promise;
        if (!base64 || base64.length === 0) {
          throw new Error("Failed to convert blob to base64");
        }

        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let j = 0; j < binaryString.length; j++) {
          bytes[j] = binaryString.charCodeAt(j);
        }
        uploadData = bytes.buffer;
      }

      // Upload to Supabase
      const { data, error } = await supabase.storage
        .from("product-images")
        .upload(filePath, uploadData, {
          contentType: contentType,
          cacheControl: "3600",
          upsert: false,
        });

      if (error) {
        throw new Error(`Failed to upload image: ${error.message}`);
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      uploadedUrls.push(urlData.publicUrl);
    } catch (error) {
      console.error(`Error processing image ${i + 1}:`, error);
      throw new Error(
        `Failed to upload image ${i + 1}: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }

  return uploadedUrls;
};

// Create refund request
export const createRefundRequest = createAsyncThunk(
  "refunds/createRefundRequest",
  async (
    refundData: CreateRefundRequestData,
    { rejectWithValue }
  ): Promise<RefundRequestWithItems> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Validate: Check if order exists and belongs to user
      console.log("Fetching order for refund:", refundData.order_id);
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", refundData.order_id)
        .eq("user_id", user.id)
        .single();

      if (orderError) {
        console.error("Error fetching order:", orderError);
        console.error("Error details:", {
          message: orderError.message,
          details: orderError.details,
          hint: orderError.hint,
          code: orderError.code,
        });
        throw new Error(
          orderError.message || orderError.details || "Failed to fetch order"
        );
      }
      if (!order) {
        console.error("Order not found:", refundData.order_id);
        throw new Error("Order not found");
      }

      console.log("Order fetched successfully:", {
        id: order.id,
        status: order.status,
        completed_at: order.completed_at,
        items_count: order.order_items?.length || 0,
      });

      // Validate: Check if order is completed
      if (order.status !== "completed") {
        throw new Error("Refunds can only be requested for completed orders");
      }

      // Validate: Check if order is within 7 days of completion
      if (!order.completed_at) {
        throw new Error("Order completion date not found");
      }

      const completedDate = new Date(order.completed_at);
      const now = new Date();
      const daysSinceCompletion =
        (now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSinceCompletion > 7) {
        throw new Error(
          "Refund requests can only be made within 7 days of order completion"
        );
      }

      // Validate: Check if refund request already exists for this order
      const { data: existingRequest, error: checkError } = await supabase
        .from("refund_requests")
        .select("id")
        .eq("order_id", refundData.order_id)
        .maybeSingle();

      // PGRST116 means no rows found, which is expected if no refund request exists
      if (checkError && checkError.code !== "PGRST116") {
        console.error(
          "Error checking for existing refund request:",
          checkError
        );
        throw new Error(
          checkError.message || "Failed to check for existing refund request"
        );
      }

      if (existingRequest) {
        throw new Error("A refund request already exists for this order");
      }

      // Validate: Check if image count is within limit
      if (refundData.image_uris.length > 10) {
        throw new Error("Maximum 10 images allowed per refund request");
      }

      // Get order items and calculate refund amounts
      const selectedOrderItems = order.order_items.filter((item: any) =>
        refundData.order_item_ids.includes(item.id)
      );

      if (selectedOrderItems.length === 0) {
        throw new Error("No valid items selected for refund");
      }

      // Calculate refund amounts (sum of item prices only, no shipping/fees)
      // Store both admin_refund_amount (customer price) and merchant_refund_amount (merchant price)
      let totalAdminRefundAmount = 0;
      let totalMerchantRefundAmount = 0;
      const refundRequestItemsData: any[] = [];

      for (const item of selectedOrderItems) {
        const quantity = refundData.quantities[item.id] || item.quantity;
        if (quantity > item.quantity) {
          throw new Error(
            `Cannot refund more than ordered quantity for ${item.product_name}`
          );
        }

        // Calculate refund amounts at both prices
        // admin_refund_amount: what customer paid (admin_price, fallback to product_price)
        const adminItemPrice = item.admin_price ?? item.product_price;
        const adminRefundAmount = adminItemPrice * quantity;

        // merchant_refund_amount: what merchant receives (product_price)
        const merchantRefundAmount = item.product_price * quantity;

        totalAdminRefundAmount += adminRefundAmount;
        totalMerchantRefundAmount += merchantRefundAmount;

        refundRequestItemsData.push({
          order_item_id: item.id,
          quantity: quantity,
          refund_amount: adminRefundAmount, // Keep for backward compatibility (customer-facing)
          admin_refund_amount: adminRefundAmount,
          merchant_refund_amount: merchantRefundAmount,
        });
      }

      // Create refund request (without images first)
      // Include order_identifier (merchant-prefixed order ID) for easier reference
      console.log("Creating refund request with data:", {
        order_id: refundData.order_id,
        order_identifier: order.order_id, // Merchant-prefixed order ID
        user_id: user.id,
        status: "pending",
        refund_amount: totalAdminRefundAmount,
        admin_refund_amount: totalAdminRefundAmount,
        merchant_refund_amount: totalMerchantRefundAmount,
        reason: refundData.reason,
        image_urls: [],
      });

      const { data: refundRequest, error: createError } = await supabase
        .from("refund_requests")
        .insert({
          order_id: refundData.order_id,
          order_identifier: order.order_id, // Store merchant-prefixed order ID
          user_id: user.id,
          status: "pending",
          refund_amount: totalAdminRefundAmount, // Customer-facing total (admin price)
          admin_refund_amount: totalAdminRefundAmount, // Total at customer/admin price
          merchant_refund_amount: totalMerchantRefundAmount, // Total at merchant price
          reason: refundData.reason,
          image_urls: [],
        })
        .select()
        .single();

      if (createError) {
        console.error("Error creating refund request:", createError);
        console.error("Error details:", {
          message: createError.message,
          details: createError.details,
          hint: createError.hint,
          code: createError.code,
        });
        throw new Error(
          createError.message ||
            createError.details ||
            "Failed to create refund request"
        );
      }
      if (!refundRequest) {
        console.error("Refund request creation returned null");
        throw new Error("Failed to create refund request");
      }

      console.log("Refund request created successfully:", refundRequest.id);

      // Upload images if provided
      let imageUrls: string[] = [];
      if (refundData.image_uris.length > 0) {
        try {
          imageUrls = await uploadRefundImages(
            refundData.image_uris,
            refundRequest.id,
            user.id
          );

          // Update refund request with image URLs
          const { error: updateError } = await supabase
            .from("refund_requests")
            .update({ image_urls: imageUrls })
            .eq("id", refundRequest.id);

          if (updateError) {
            console.error(
              "Error updating refund request with images:",
              updateError
            );
            // Don't throw - refund request is created, images are optional
          }
        } catch (imageError) {
          console.error("Error uploading images:", imageError);
          // Don't throw - refund request is created, images are optional
        }
      }

      // Create refund request items
      console.log("Creating refund request items:", refundRequestItemsData);
      const { data: refundRequestItems, error: itemsError } = await supabase
        .from("refund_request_items")
        .insert(
          refundRequestItemsData.map((item) => ({
            ...item,
            refund_request_id: refundRequest.id,
          }))
        )
        .select()
        .returns<any[]>();

      if (itemsError) {
        console.error("Error creating refund request items:", itemsError);
        console.error("Error details:", {
          message: itemsError.message,
          details: itemsError.details,
          hint: itemsError.hint,
          code: itemsError.code,
        });
        // Rollback: delete refund request if items creation fails
        await supabase
          .from("refund_requests")
          .delete()
          .eq("id", refundRequest.id);
        throw new Error(
          itemsError.message ||
            itemsError.details ||
            "Failed to create refund request items"
        );
      }

      console.log(
        "Refund request items created successfully:",
        refundRequestItems?.length
      );

      // Update order status to refund_in_progress
      const { error: orderUpdateError } = await supabase
        .from("orders")
        .update({ status: "refund_in_progress" })
        .eq("id", refundData.order_id);

      if (orderUpdateError) {
        console.error("Error updating order status:", orderUpdateError);
        // Don't throw - refund request is created successfully
      }

      // Fetch complete refund request with items
      const { data: completeRequest, error: fetchError } = await supabase
        .from("refund_requests")
        .select(
          `
          *,
          refund_request_items(
            *,
            order_item:order_items(*)
          )
        `
        )
        .eq("id", refundRequest.id)
        .single();

      if (fetchError) throw fetchError;
      if (!completeRequest) throw new Error("Failed to fetch refund request");

      return completeRequest as RefundRequestWithItems;
    } catch (error) {
      console.error("Detailed refund request creation error:", error);
      console.error("Error type:", typeof error);
      console.error(
        "Error message:",
        error instanceof Error ? error.message : error
      );
      if (error instanceof Error && error.stack) {
        console.error("Error stack:", error.stack);
      }

      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Failed to create refund request";

      return rejectWithValue(errorMessage);
    }
  }
);

// Fetch user's refund requests
export const fetchUserRefundRequests = createAsyncThunk(
  "refunds/fetchUserRefundRequests",
  async (_, { rejectWithValue }): Promise<RefundRequestWithItems[]> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from("refund_requests")
        .select(
          `
          *,
          refund_request_items(
            *,
            order_item:order_items(*)
          ),
          order:orders(id, order_number, order_id, status, total_amount)
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []) as RefundRequestWithItems[];
    } catch (error) {
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch refund requests"
      );
    }
  }
);

// Fetch refund request by ID
export const fetchRefundRequestById = createAsyncThunk(
  "refunds/fetchRefundRequestById",
  async (
    refundRequestId: string,
    { rejectWithValue }
  ): Promise<RefundRequestWithItems> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from("refund_requests")
        .select(
          `
          *,
          refund_request_items(
            *,
            order_item:order_items(*)
          ),
          order:orders(id, order_number, order_id, status, total_amount)
        `
        )
        .eq("id", refundRequestId)
        .eq("user_id", user.id)
        .single();

      if (error) throw error;
      if (!data) throw new Error("Refund request not found");

      return data as RefundRequestWithItems;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error
          ? error.message
          : "Failed to fetch refund request"
      );
    }
  }
);

// Fetch merchant's approved refund requests
export const fetchMerchantRefundRequests = createAsyncThunk(
  "refunds/fetchMerchantRefundRequests",
  async (_, { rejectWithValue }): Promise<RefundRequestWithItems[]> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      console.log("Fetching merchant refund requests for user:", user.id);

      // First, get order IDs where merchant is product owner
      // This ensures we only fetch refunds for merchant's orders
      const { data: merchantOrders, error: ordersError } = await supabase
        .from("orders")
        .select("id")
        .eq("product_owner_id", user.id);

      if (ordersError) {
        console.error("Error fetching merchant orders:", ordersError);
        throw ordersError;
      }

      const merchantOrderIds = merchantOrders?.map((o) => o.id) || [];
      console.log("Merchant order IDs:", merchantOrderIds.length);

      if (merchantOrderIds.length === 0) {
        console.log("No orders found for merchant, returning empty array");
        return [];
      }

      // Fetch refund requests for orders where merchant is the product owner
      // Only approved refunds
      // Join with orders to get customer info
      const { data, error } = await supabase
        .from("refund_requests")
        .select(
          `
          *,
          refund_request_items(
            *,
            order_item:order_items(*)
          ),
          order:orders!inner(
            id,
            order_number,
            order_id,
            status,
            total_amount,
            product_owner_id,
            user_id,
            created_at,
            completed_at,
            delivery_address_name,
            delivery_address_full,
            delivery_address_phone
          )
        `
        )
        .eq("status", "approved")
        .in("order_id", merchantOrderIds)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching merchant refund requests:", error);
        console.error("Error details:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        throw error;
      }

      console.log("Raw refund requests fetched:", data?.length || 0);

      // Filter to only include refunds for orders where merchant is product_owner
      // RLS should handle this, but we filter in app as well for safety
      const filteredData = (data || []).filter((refund) => {
        const order = refund.order as any;
        if (!order) {
          console.warn("Refund request missing order data:", refund.id);
          return false;
        }
        const isMerchantOrder = order.product_owner_id === user.id;
        if (!isMerchantOrder) {
          console.log(
            "Filtering out refund - not merchant's order:",
            refund.id,
            "product_owner_id:",
            order.product_owner_id,
            "user.id:",
            user.id
          );
        }
        return isMerchantOrder;
      }) as RefundRequestWithItems[];

      console.log(
        "Filtered refund requests for merchant:",
        filteredData.length
      );

      return filteredData;
    } catch (error) {
      console.error("Detailed merchant refund fetch error:", error);
      console.error("Error type:", typeof error);
      console.error(
        "Error message:",
        error instanceof Error ? error.message : error
      );
      if (error && typeof error === "object" && "code" in error) {
        console.error("Error code:", (error as any).code);
        console.error("Error details:", (error as any).details);
        console.error("Error hint:", (error as any).hint);
      }

      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Failed to fetch merchant refund requests";

      return rejectWithValue(errorMessage);
    }
  }
);
