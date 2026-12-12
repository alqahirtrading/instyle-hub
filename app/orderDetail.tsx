import { formatCurrency } from "@/constants/functions";
import { orderNotificationService } from "@/src/services/orderNotificationService";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BackButton from "../components/ui/BackButton";
import CustomButton from "../components/ui/CustomButton";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { cancelOrder } from "../src/actions/ordersActions";
import { useAppDispatch } from "../src/store/hooks";
import { OrderItem } from "../src/types/orders";
import {
  displayNameForCustomer,
  displayPhoneForCustomer,
  isScrubbedCustomerPii,
} from "../src/utils/customerAccountDeletion";
import {
  getOrderItemPrice,
  getOrderItemTotal,
} from "../src/utils/orderPriceUtils";
import { toSupabaseThumbnailUrl } from "../src/utils/supabaseImage";

interface RefundRequest {
  id: string;
  order_id: string;
  status: string;
  refund_amount: number;
  refund_request_items?: {
    id: string;
    order_item_id: string;
    quantity: number;
    refund_amount: number;
    merchant_refund_amount?: number;
    order_item?: OrderItem;
  }[];
}

interface Order {
  id: string;
  user_id: string;
  product_owner_id: string;
  merchant_ids?: string[];
  order_number: string;
  order_id?: string;
  status: string;
  payment_method: string;
  payment_status: string;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total_amount: number;
  delivery_address_id?: string;
  delivery_address?: any;
  estimated_delivery_date?: string;
  notes?: string;
  tracking_number?: string;
  current_location?: string;
  current_latitude?: number;
  current_longitude?: number;
  delivery_person_name?: string;
  delivery_person_phone?: string;
  order_items: OrderItem[];
  refund_request?: RefundRequest;
  refunded_amount?: number;
  final_amount?: number; // total_amount - refunded_amount (customer view)
  merchant_items_total?: number; // Sum of order_items.total_price (merchant view, no delivery fees)
  created_at: string;
  updated_at: string;
}

const ORDER_STATUSES = [
  "pending",
  // "ongoing",
  // "packing",
  "picked",
  // "in_transit",
  // "completed",
  // "cancelled",
];

export default function OrderDetailScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useUserProfile();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [merchantName, setMerchantName] = useState<string | null>(null);
  const dispatch = useAppDispatch();

  const orderId = params.orderId as string;

  // Determine if viewer is a customer or merchant
  // Customer: user.id === order.user_id
  // Merchant: user.id is in order.merchant_ids array
  const isViewerCustomer = order
    ? order.user_id === user?.id &&
      !(user?.id && order.merchant_ids && order.merchant_ids.includes(user.id))
    : userProfile?.user_type === "customer" || userProfile?.is_client === true;

  useEffect(() => {
    if (orderId) {
      fetchOrderDetails();
    }
  }, [orderId]);

  const fetchOrderDetails = async () => {
    if (!orderId || !user) return;

    setLoading(true);
    try {
      // Determine viewer type first (try to fetch as customer, then as merchant)
      // First, try to fetch as customer
      let orderQuery = supabase
        .from("orders")
        .select(
          `
          *,
          order_items(*),
          delivery_address:user_addresses(*)
        `,
        )
        .eq("id", orderId)
        .eq("user_id", user.id); // Try as customer first

      let { data: orderData, error: orderError } = await orderQuery.single();

      // If not found as customer, try as merchant
      if (orderError || !orderData) {
        orderQuery = supabase
          .from("orders")
          .select(
            `
            *,
            order_items(*),
            delivery_address:user_addresses(*)
          `,
          )
          .eq("id", orderId)
          .contains("merchant_ids", [user.id]); // Try as merchant

        const merchantResult = await orderQuery.single();
        orderData = merchantResult.data;
        orderError = merchantResult.error;
      }

      if (orderError) {
        console.error("Error fetching order:", orderError);
        Alert.alert("Error", "Failed to fetch order details");
        return;
      }

      console.log("Order data fetched:", {
        id: orderData.id,
        product_owner_id: orderData.product_owner_id,
        order_id: orderData.order_id,
        order_number: orderData.order_number,
      });

      // If embedding didn't resolve (no FK), fallback to a single address fetch
      if (!orderData.delivery_address && orderData.delivery_address_id) {
        const { data: addressData } = await supabase
          .from("user_addresses")
          .select("*")
          .eq("id", orderData.delivery_address_id)
          .single();
        if (addressData) orderData.delivery_address = addressData;
      }

      // Check if order_items came through the nested query
      // If not, fetch them separately (after RLS policy is added)
      if (!orderData.order_items || orderData.order_items.length === 0) {
        console.log("Order items not in nested query, fetching separately...");

        // Fetch order_items separately
        // After running the SQL migration (add_product_owner_order_items_policy.sql),
        // product owners will be able to view order items for their orders
        const { data: orderItemsData, error: orderItemsError } = await supabase
          .from("order_items")
          .select("*")
          .eq("order_id", orderId);

        if (orderItemsError) {
          console.error("Error fetching order items:", orderItemsError);
          console.warn(
            "Note: You may need to run the SQL migration: add_product_owner_order_items_policy.sql",
          );
          // Continue with empty array if fetch fails
          orderData.order_items = [];
        } else {
          orderData.order_items = orderItemsData || [];
          console.log("Order items fetched separately:", {
            count: orderData.order_items.length,
            items: orderData.order_items,
          });
        }
      } else {
        console.log("Order items came through nested query:", {
          count: orderData.order_items.length,
        });
      }

      // Ensure order_items is always an array
      if (!orderData.order_items) {
        orderData.order_items = [];
      }

      // Fetch product details for order items (SKU and other product info)
      if (orderData.order_items && orderData.order_items.length > 0) {
        const productIds = orderData.order_items.map(
          (item: any) => item.product_id,
        );

        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select(
            "id, user_id, sku, image_urls, description, categories(id, name), brand, model, material, weight, weight_unit, dimensions, condition, expiry_date",
          )
          .in("id", productIds);

        if (!productsError && productsData) {
          // Create maps for product data and product owner
          const productMap = new Map(
            productsData.map((p: any) => [
              p.id,
              {
                user_id: p.user_id,
                sku: p.sku,
                image_urls: p.image_urls || [],
                description: p.description,
                category_name: p.categories?.name || null,
                brand: p.brand,
                model: p.model,
                material: p.material,
                weight: p.weight,
                weight_unit: p.weight_unit,
                dimensions: p.dimensions,
                condition: p.condition,
                expiry_date: p.expiry_date,
              },
            ]),
          );

          // Filter order items to only include items where product belongs to current merchant (if viewing as merchant)
          // For customers, show all items
          // Determine if viewer is a customer or merchant based on order data
          const merchantIds = orderData.merchant_ids || [];
          const isMerchantViewer = user?.id && merchantIds.includes(user.id);
          const isCustomerViewer =
            orderData.user_id === user?.id && !isMerchantViewer;
          const filteredOrderItems = isCustomerViewer
            ? orderData.order_items
            : orderData.order_items.filter((item: any) => {
                const productData = productMap.get(item.product_id);
                return productData?.user_id === user?.id;
              });

          // Enhance each filtered order item with product data
          orderData.order_items = filteredOrderItems.map((item: any) => {
            const productData = productMap.get(item.product_id);
            return {
              ...item,
              sku: productData?.sku || undefined,
              product_image_urls: productData?.image_urls || [],
              product_description:
                productData?.description || item.product_description,
              product_category_name: productData?.category_name || undefined,
              product_brand: productData?.brand || undefined,
              product_model: productData?.model || undefined,
              product_material: productData?.material || undefined,
              product_weight: productData?.weight || undefined,
              product_weight_unit: productData?.weight_unit || undefined,
              product_dimensions: productData?.dimensions || undefined,
              product_condition: productData?.condition || undefined,
              product_expiry_date: productData?.expiry_date || undefined,
            };
          });
        }
      } else {
        // Ensure order_items is always an array
        orderData.order_items = [];
      }

      console.log("Final order data with items:", {
        order_items_count: orderData.order_items?.length || 0,
        order_items: orderData.order_items,
      });

      // Fetch merchant information
      if (orderData.product_owner_id) {
        try {
          const { data: merchantData, error: merchantError } = await supabase
            .from("users")
            .select("name, store_name")
            .eq("id", orderData.product_owner_id)
            .single();

          if (!merchantError && merchantData) {
            // Use store_name if available, otherwise use name
            const name = merchantData.store_name || merchantData.name || null;
            setMerchantName(name);
          }
        } catch (error) {
          console.error("Error fetching merchant info:", error);
        }
      }

      // Fetch refund request for this order (only approved refunds)
      let refundRequest = null;
      let refundedAmount = 0;
      try {
        const { data: refundData, error: refundError } = await supabase
          .from("refund_requests")
          .select(
            `
            *,
            refund_request_items(
              *,
              order_item:order_items(*)
            )
          `,
          )
          .eq("order_id", orderId)
          .eq("status", "approved")
          .maybeSingle();

        if (!refundError && refundData) {
          // Determine if viewer is a customer or merchant based on order data
          const merchantIds = orderData.merchant_ids || [];
          const isMerchantViewer = user?.id && merchantIds.includes(user.id);
          const isCustomerViewer =
            orderData.user_id === user?.id && !isMerchantViewer;

          // Filter refund request items to only show items belonging to current merchant (if viewing as merchant)
          // For customers, show all refund items
          if (!isCustomerViewer && refundData.refund_request_items) {
            // Create a set of order item IDs that belong to the merchant (from filtered order items)
            const merchantOrderItemIds = new Set(
              orderData.order_items.map((item: any) => item.id),
            );

            // Filter refund request items to only include those referencing merchant's order items
            refundData.refund_request_items =
              refundData.refund_request_items.filter((ri: any) =>
                merchantOrderItemIds.has(ri.order_item_id),
              );

            // Recalculate refund amount based on filtered items (use merchant price for merchant view)
            refundedAmount =
              refundData.refund_request_items.reduce((sum: number, ri: any) => {
                // Prefer order_item total_price (merchant price) for accuracy
                const oi = ri.order_item;
                if (oi && oi.total_price != null && oi.quantity > 0) {
                  const unitPrice = oi.total_price / oi.quantity;
                  return sum + unitPrice * ri.quantity;
                }
                return (
                  sum + (ri.merchant_refund_amount ?? ri.refund_amount ?? 0)
                );
              }, 0) || 0;
          } else {
            refundedAmount = refundData.refund_amount || 0;
          }

          refundRequest = refundData;
        }
      } catch (error) {
        console.error("Error fetching refund request:", error);
      }

      // Calculate merchant items total (sum of order_items.total_price)
      // For merchants, we only show item prices, not delivery fees
      const merchantItemsTotal =
        orderData.order_items?.reduce(
          (sum: number, item: any) => sum + (item.total_price || 0),
          0,
        ) || 0;

      // Final amount for customer view (includes delivery fees)
      const finalAmount = orderData.total_amount - refundedAmount;

      // Add refund information to order
      const orderWithRefund = {
        ...orderData,
        refund_request: refundRequest || undefined,
        refunded_amount: refundedAmount,
        final_amount: finalAmount,
        // Store merchant items total for merchant view calculations
        merchant_items_total: merchantItemsTotal,
      };

      setOrder(orderWithRefund);
      setSelectedStatus(orderWithRefund.status);
    } catch (error) {
      console.error("Error fetching order details:", error);
      Alert.alert("Error", "Failed to fetch order details");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!order || !selectedStatus || selectedStatus === order.status) return;

    // Only allow status updates when order status is "pending"
    if (order.status !== "pending") {
      Alert.alert(
        "Not Allowed",
        "Only pending orders can have their status updated. Once the status changes from pending, it cannot be updated by the merchant.",
      );
      return;
    }

    console.log("Updating order status:", {
      orderId: order.id,
      currentStatus: order.status,
      newStatus: selectedStatus,
      userId: user?.id,
    });

    setUpdatingStatus(true);
    try {
      // First, let's check if we can read the order
      const { data: checkData, error: checkError } = await supabase
        .from("orders")
        .select("*")
        .eq("id", order.id)
        .single();

      if (checkError) {
        console.error("Error checking order:", checkError);
        Alert.alert("Error", "Cannot access order");
        return;
      }

      console.log("Order data from database:", checkData);

      // Now try to update
      const { data: updateData, error: updateError } = await supabase
        .from("orders")
        .update({
          status: selectedStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .select();

      if (updateError) {
        console.error("Error updating order status:", updateError);
        console.error("Error details:", {
          message: updateError.message,
          details: updateError.details,
          hint: updateError.hint,
        });
        Alert.alert(
          "Error",
          `Failed to update order status: ${updateError.message}`,
        );
        return;
      }

      console.log("Update response:", updateData);
      console.log("Order status updated successfully");

      // Send notification to customer about status change
      try {
        await orderNotificationService.notifyCustomerOrderStatus(
          order.user_id,
          {
            orderId: order.id,
            orderNumber: order.order_id || order.order_number,
            status: selectedStatus,
            oldStatus: order.status,
            customerId: order.user_id,
          },
        );
        console.log("Customer notification sent successfully");
      } catch (notificationError) {
        console.error(
          "Failed to send customer notification:",
          notificationError,
        );
        // Don't throw error for notification failure - order update was successful
      }

      // Update local state
      setOrder({ ...order, status: selectedStatus });
      setShowStatusDropdown(false);
      Alert.alert("Success", "Order status updated successfully");
    } catch (error) {
      console.error("Error updating order status:", error);
      Alert.alert("Error", "Failed to update order status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;

    // Show confirmation alert
    Alert.alert(
      "Cancel Order",
      "Are you sure you want to cancel this order? This action cannot be undone.",
      [
        {
          text: "No",
          style: "cancel",
        },
        {
          text: "Yes, Cancel Order",
          style: "destructive",
          onPress: async () => {
            setCancelling(true);
            try {
              await dispatch(cancelOrder(order.id)).unwrap();

              // Refresh order data
              await fetchOrderDetails();

              Alert.alert("Success", "Order has been cancelled successfully");
            } catch (error: any) {
              console.error("Error cancelling order:", error);
              Alert.alert(
                "Error",
                error?.message || "Failed to cancel order. Please try again.",
              );
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return colors.accent;
      case "ongoing":
        return colors.primary;
      case "packing":
        return colors.primary;
      case "picked":
        return colors.primary;
      case "in_transit":
        return colors.primary;
      case "completed":
        return colors.success;
      case "cancelled":
        return colors.danger;
      default:
        return colors.secondaryText;
    }
  };

  const formatStatus = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1).replace("_", " ");
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    // Use toLocaleString once to avoid multiple formatter allocations
    return d.toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
            Loading order details...
          </Text>
        </View>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: colors.danger }]}>
            Order not found
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Order #{order.order_id || order.order_number || order.id || "—"}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 100 + insets.bottom,
        }}
      >
        {/* Order Status Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Order Status
          </Text>
          <View style={styles.statusContainer}>
            <View style={styles.currentStatus}>
              <Text
                style={[styles.statusLabel, { color: colors.secondaryText }]}
              >
                Current Status:
              </Text>
              <Text
                style={[
                  styles.statusValue,
                  { color: getStatusColor(order.status) },
                ]}
              >
                {formatStatus(order.status)}
              </Text>
            </View>

            {/* Status Update Dropdown - Only allow when status is pending */}
            {order.status === "pending" && !isViewerCustomer && (
              <View style={styles.statusUpdateContainer}>
                <Text
                  style={[styles.statusLabel, { color: colors.secondaryText }]}
                >
                  Update Status:
                </Text>
                <TouchableOpacity
                  style={[
                    styles.statusDropdown,
                    { borderColor: colors.lightGray },
                  ]}
                  onPress={() => setShowStatusDropdown(!showStatusDropdown)}
                >
                  <Text
                    style={[styles.dropdownText, { color: colors.darkText }]}
                  >
                    {selectedStatus
                      ? formatStatus(selectedStatus)
                      : "Select status"}
                  </Text>
                  <Text
                    style={[
                      styles.dropdownArrow,
                      { color: colors.secondaryText },
                    ]}
                  >
                    ▼
                  </Text>
                </TouchableOpacity>

                {showStatusDropdown && (
                  <View
                    style={[
                      styles.dropdownMenu,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    {ORDER_STATUSES.map((status) => (
                      <TouchableOpacity
                        key={status}
                        style={[
                          styles.dropdownItem,
                          selectedStatus === status && {
                            backgroundColor: colors.primary + "20",
                          },
                        ]}
                        onPress={() => {
                          setSelectedStatus(status);
                          setShowStatusDropdown(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            { color: colors.darkText },
                            selectedStatus === status && {
                              color: colors.primary,
                            },
                          ]}
                        >
                          {formatStatus(status)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {selectedStatus !== order.status && (
                  <CustomButton
                    title="Update Status"
                    variant="primary"
                    onPress={handleUpdateStatus}
                    loading={updatingStatus}
                    containerStyle={styles.updateButton}
                  />
                )}
              </View>
            )}
          </View>
        </View>

        {/* Cancel Order Button (for customers only) */}
        {isViewerCustomer &&
          [
            "pending",
            "ongoing",
            "packing",
            "picked",
            "assigning_delivery",
          ].includes(order.status) && (
            <View style={styles.section}>
              <CustomButton
                title="Cancel Order"
                variant="danger"
                onPress={handleCancelOrder}
                loading={cancelling}
                containerStyle={styles.cancelButton}
              />
            </View>
          )}

        {/* Order Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Order Information
          </Text>
          <View style={styles.infoContainer}>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.secondaryText }]}>
                Order Date:
              </Text>
              <Text style={[styles.infoValue, { color: colors.darkText }]}>
                {formatDate(order.created_at)}
              </Text>
            </View>
            {/* <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.secondaryText }]}>
                Payment Method:
              </Text>
              <Text style={[styles.infoValue, { color: colors.darkText }]}>
                {order.payment_method === "cash_on_delivery"
                  ? "Cash on Delivery"
                  : "Card Payment"}
              </Text>
            </View> */}
            {/*  <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.secondaryText }]}>
                Payment Status:
            </Text>
            <Text style={[styles.infoValue, { color: colors.darkText }]}>
              {formatStatus(order.payment_status)}
            </Text>
          </View> */}
            {order.estimated_delivery_date && (
              <View style={styles.infoRow}>
                <Text
                  style={[styles.infoLabel, { color: colors.secondaryText }]}
                >
                  Estimated Delivery:
                </Text>
                <Text style={[styles.infoValue, { color: colors.darkText }]}>
                  {new Date(order.estimated_delivery_date).toLocaleDateString()}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Order Items Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Order Items
          </Text>
          <View style={styles.itemsContainer}>
            {order.order_items && order.order_items.length > 0 ? (
              order.order_items.map((item) => {
                const productImageUrl =
                  item.product_image_urls && item.product_image_urls.length > 0
                    ? item.product_image_urls[0]
                    : null;

                // Check if item is refunded
                const refundedItemIds = new Set(
                  order.refund_request?.refund_request_items?.map(
                    (ri) => ri.order_item_id,
                  ) || [],
                );
                const refundedItemsMap = new Map<string, number>();
                order.refund_request?.refund_request_items?.forEach((ri) => {
                  refundedItemsMap.set(ri.order_item_id, ri.quantity);
                });

                const isRefunded = refundedItemIds.has(item.id);
                const refundedQty = refundedItemsMap.get(item.id) || 0;
                const isPartiallyRefunded =
                  refundedQty > 0 && refundedQty < item.quantity;

                return (
                  <View key={item.id} style={styles.itemCard}>
                    <View style={styles.itemTopSection}>
                      {productImageUrl && (
                        <Image
                          source={[
                            {
                              uri: toSupabaseThumbnailUrl(productImageUrl, {
                                // width: 200,
                                quality: 70,
                              }),
                            },
                            { uri: productImageUrl },
                          ]}
                          style={styles.itemImage}
                          contentFit="cover"
                          transition={200}
                        />
                      )}
                      <View style={styles.itemHeader}>
                        <View style={styles.itemNameContainer}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            <Text
                              style={[
                                styles.itemName,
                                {
                                  color:
                                    isRefunded || isPartiallyRefunded
                                      ? colors.secondaryText
                                      : colors.darkText,
                                  textDecorationLine:
                                    isRefunded || isPartiallyRefunded
                                      ? "line-through"
                                      : "none",
                                },
                              ]}
                            >
                              {item.product_name}
                            </Text>
                            {isRefunded && (
                              <Text
                                style={[
                                  styles.refundedBadge,
                                  {
                                    color: colors.danger,
                                    backgroundColor: colors.danger + "15",
                                  },
                                ]}
                              >
                                Refunded
                              </Text>
                            )}
                            {isPartiallyRefunded && (
                              <Text
                                style={[
                                  styles.refundedBadge,
                                  {
                                    color: colors.warning,
                                    backgroundColor: colors.warning + "15",
                                  },
                                ]}
                              >
                                Partial
                              </Text>
                            )}
                          </View>
                          {merchantName && (
                            <Text
                              style={[
                                styles.merchantName,
                                { color: colors.secondaryText },
                              ]}
                            >
                              by {merchantName}
                            </Text>
                          )}
                        </View>
                        <Text
                          style={[styles.itemPrice, { color: colors.primary }]}
                        >
                          {formatCurrency(
                            getOrderItemPrice(item, isViewerCustomer),
                          )}
                        </Text>
                      </View>
                    </View>

                    {/* Core product details */}
                    <View style={styles.itemDetails}>
                      {item.product_description && (
                        <Text
                          style={[
                            styles.itemDescription,
                            { color: colors.secondaryText },
                          ]}
                        >
                          {item.product_description}
                        </Text>
                      )}

                      {item.sku && (
                        <Text
                          style={[
                            styles.itemSku,
                            { color: colors.secondaryText },
                          ]}
                        >
                          SKU: {item.sku}
                        </Text>
                      )}

                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Text
                          style={[
                            styles.itemQuantity,
                            {
                              color:
                                isRefunded || isPartiallyRefunded
                                  ? colors.secondaryText
                                  : colors.darkText,
                            },
                          ]}
                        >
                          Quantity: {item.quantity}
                        </Text>
                        {isPartiallyRefunded && (
                          <Text
                            style={[
                              styles.refundedQuantity,
                              { color: colors.danger },
                            ]}
                          >
                            ({refundedQty} refunded)
                          </Text>
                        )}
                      </View>

                      <Text
                        style={[styles.itemTotal, { color: colors.darkText }]}
                      >
                        Total:{" "}
                        {formatCurrency(
                          getOrderItemTotal(item, isViewerCustomer),
                        )}
                      </Text>

                      {/* Snapshot product metadata */}
                      {item.product_category_name && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Category: {item.product_category_name}
                        </Text>
                      )}
                      {item.product_brand && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Brand: {item.product_brand}
                        </Text>
                      )}
                      {item.product_model && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Model: {item.product_model}
                        </Text>
                      )}
                      {item.product_material && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Material: {item.product_material}
                        </Text>
                      )}
                      {item.product_condition && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Condition: {item.product_condition}
                        </Text>
                      )}
                      {item.product_expiry_date && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Expiry:{" "}
                          {new Date(
                            item.product_expiry_date,
                          ).toLocaleDateString()}
                        </Text>
                      )}
                      {item.product_weight != null && (
                        <Text
                          style={[
                            styles.itemMeta,
                            { color: colors.secondaryText },
                          ]}
                        >
                          Weight: {item.product_weight}{" "}
                          {item.product_weight_unit}
                        </Text>
                      )}
                      {item.product_dimensions &&
                        item.product_dimensions.length != null &&
                        item.product_dimensions.width != null &&
                        item.product_dimensions.height != null && (
                          <Text
                            style={[
                              styles.itemMeta,
                              { color: colors.secondaryText },
                            ]}
                          >
                            Dimensions: {item.product_dimensions.length} x{" "}
                            {item.product_dimensions.width} x{" "}
                            {item.product_dimensions.height}{" "}
                            {item.product_dimensions.unit ?? ""}
                          </Text>
                        )}
                    </View>

                    {(item.selected_size || item.selected_color) && (
                      <View style={styles.itemVariants}>
                        {item.selected_size && (
                          <Text
                            style={[
                              styles.variantText,
                              { color: colors.secondaryText },
                            ]}
                          >
                            Size: {item.selected_size}
                          </Text>
                        )}
                        {item.selected_color && (
                          <Text
                            style={[
                              styles.variantText,
                              { color: colors.secondaryText },
                            ]}
                          >
                            Color: {item.selected_color}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyItemsContainer}>
                <Text
                  style={[
                    styles.emptyItemsText,
                    { color: colors.secondaryText },
                  ]}
                >
                  No items found in this order
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Refund Information Section */}
        {order.refund_request && (order.refunded_amount ?? 0) > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Refund Information
            </Text>
            <View
              style={[
                styles.refundInfo,
                { backgroundColor: colors.lightGray + "40" },
              ]}
            >
              {(() => {
                // For merchants: calculate total from order items only (no delivery fees)
                // For customers: use total_amount (includes delivery fees)
                const itemsTotal = isViewerCustomer
                  ? order.total_amount
                  : order.order_items.reduce(
                      (sum: number, item: any) => sum + item.total_price,
                      0,
                    );
                const finalAmount = itemsTotal - (order.refunded_amount || 0);

                return (
                  <>
                    <View style={styles.refundRow}>
                      <Text
                        style={[
                          styles.refundLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        {isViewerCustomer ? "Original Total:" : "Items Total:"}
                      </Text>
                      <Text
                        style={[styles.refundValue, { color: colors.darkText }]}
                      >
                        {formatCurrency(itemsTotal)}
                      </Text>
                    </View>
                    <View style={styles.refundRow}>
                      <Text
                        style={[styles.refundLabel, { color: colors.danger }]}
                      >
                        Refunded:
                      </Text>
                      <Text
                        style={[styles.refundValue, { color: colors.danger }]}
                      >
                        -{formatCurrency(order.refunded_amount || 0)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.refundRow,
                        styles.finalAmountRow,
                        { borderTopColor: colors.lightGray },
                      ]}
                    >
                      <Text
                        style={[
                          styles.finalAmountLabel,
                          { color: colors.darkText },
                        ]}
                      >
                        Final Amount:
                      </Text>
                      <Text
                        style={[
                          styles.finalAmountValue,
                          { color: colors.primary },
                        ]}
                      >
                        {formatCurrency(finalAmount)}
                      </Text>
                    </View>
                  </>
                );
              })()}
              {order.refund_request.refund_request_items &&
                order.refund_request.refund_request_items.length > 0 && (
                  <View style={styles.refundedItemsContainer}>
                    <Text
                      style={[
                        styles.refundedItemsLabel,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Refunded Items:
                    </Text>
                    {order.refund_request.refund_request_items.map((ri) => {
                      const itemRefundAmount = isViewerCustomer
                        ? (ri.refund_amount ?? 0)
                        : (() => {
                            const oi = ri.order_item;
                            if (
                              oi &&
                              oi.total_price != null &&
                              oi.quantity > 0
                            ) {
                              return (
                                (oi.total_price / oi.quantity) * ri.quantity
                              );
                            }
                            return (
                              ri.merchant_refund_amount ?? ri.refund_amount ?? 0
                            );
                          })();
                      return (
                        <View key={ri.id} style={styles.refundedItem}>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.refundedItemName,
                                {
                                  color: colors.secondaryText,
                                  textDecorationLine: "line-through",
                                },
                              ]}
                            >
                              {ri.order_item?.product_name || "Item"}
                            </Text>
                            <Text
                              style={[
                                styles.refundedItemDetails,
                                { color: colors.secondaryText },
                              ]}
                            >
                              Qty: {ri.quantity} ×{" "}
                              {formatCurrency(itemRefundAmount / ri.quantity)}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.refundedItemAmount,
                              { color: colors.danger },
                            ]}
                          >
                            -{formatCurrency(itemRefundAmount)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
            </View>
          </View>
        )}

        {/* Delivery Address Section */}
        {(order.delivery_address ||
          (order as any).customer_name ||
          (order as any).delivery_address_name) && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Delivery Address
            </Text>
            <View style={styles.addressContainer}>
              {(() => {
                const snapshotName =
                  (order as any).customer_name ||
                  (order as any).delivery_address_name ||
                  order.delivery_address?.name;
                const scrubbed =
                  !isViewerCustomer &&
                  isScrubbedCustomerPii({ snapshotName });
                if (scrubbed) {
                  return (
                    <Text
                      style={[styles.addressName, { color: colors.darkText }]}
                    >
                      Deleted customer
                    </Text>
                  );
                }
                return (
                  <>
                    <Text
                      style={[styles.addressName, { color: colors.darkText }]}
                    >
                      {isViewerCustomer
                        ? order.delivery_address?.name ||
                          (order as any).delivery_address_name
                        : displayNameForCustomer({ snapshotName })}
                    </Text>
                    {!isViewerCustomer &&
                    displayPhoneForCustomer({
                      snapshotName,
                      phone:
                        order.delivery_address?.phone ||
                        (order as any).delivery_address_phone,
                    }) ? (
                      <Text
                        style={[
                          styles.addressText,
                          { color: colors.secondaryText },
                        ]}
                      >
                        {displayPhoneForCustomer({
                          snapshotName,
                          phone:
                            order.delivery_address?.phone ||
                            (order as any).delivery_address_phone,
                        })}
                      </Text>
                    ) : null}
                    {(order.delivery_address?.full_address ||
                      (order as any).delivery_address_full) && (
                      <Text
                        style={[
                          styles.addressText,
                          { color: colors.secondaryText },
                        ]}
                      >
                        {order.delivery_address?.full_address ||
                          (order as any).delivery_address_full}
                      </Text>
                    )}
                  </>
                );
              })()}
            </View>
          </View>
        )}

        {/* Location & Tracking Section */}
        {order.current_location && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Current Location
            </Text>
            <View style={styles.locationContainer}>
              <Text
                style={[styles.locationText, { color: colors.secondaryText }]}
              >
                {order.current_location}
              </Text>
              {order.delivery_person_name && (
                <Text
                  style={[
                    styles.deliveryPerson,
                    { color: colors.secondaryText },
                  ]}
                >
                  Delivery Person: {order.delivery_person_name}
                </Text>
              )}
              {order.delivery_person_phone && (
                <Text
                  style={[
                    styles.deliveryPerson,
                    { color: colors.secondaryText },
                  ]}
                >
                  Phone: {order.delivery_person_phone}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Notes Section */}
        {order.notes && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Notes
            </Text>
            <Text style={[styles.notesText, { color: colors.secondaryText }]}>
              {order.notes}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    width: widthToDp(80),
  },
  headerSpacer: {
    width: 44,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
  },
  section: {
    paddingVertical: heightToDp(3),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  sectionTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontSize: widthToDp(4.5),
    fontFamily: "Poppins",
  },
  statusContainer: {
    gap: heightToDp(2),
  },
  currentStatus: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: heightToDp(1),
  },
  statusUpdateContainer: {
    gap: heightToDp(1),
  },
  statusLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  statusValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  statusDropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(1.5),
    backgroundColor: "#fff",
  },
  dropdownText: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  dropdownArrow: {
    fontSize: widthToDp(3),
    fontWeight: "bold",
  },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    marginTop: heightToDp(0.5),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dropdownItem: {
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(1.5),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  dropdownItemText: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  updateButton: {
    marginTop: heightToDp(1),
  },
  cancelButton: {
    marginTop: heightToDp(1),
  },
  infoContainer: {
    gap: heightToDp(1.5),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  infoValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  itemsContainer: {
    gap: heightToDp(2),
  },
  emptyItemsContainer: {
    paddingVertical: heightToDp(4),
    alignItems: "center",
    justifyContent: "center",
  },
  emptyItemsText: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  itemCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  itemTopSection: {
    flexDirection: "row",
    marginBottom: heightToDp(1),
    gap: widthToDp(3),
  },
  itemImage: {
    width: widthToDp(20),
    height: widthToDp(20),
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
  itemHeader: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: widthToDp(2),
  },
  itemNameContainer: {
    flex: 1,
    marginRight: widthToDp(2),
  },
  itemName: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  merchantName: {
    fontSize: widthToDp(3),
    fontWeight: "400",
    fontFamily: "Poppins",
    fontStyle: "italic",
  },
  itemPrice: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  itemDetails: {
    gap: heightToDp(0.5),
    marginBottom: heightToDp(0.5),
  },
  itemDescription: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  itemSku: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  itemQuantity: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  itemTotal: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  itemMeta: {
    fontSize: widthToDp(3.1),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  itemVariants: {
    flexDirection: "row",
    gap: widthToDp(2),
  },
  variantText: {
    fontSize: widthToDp(3),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  summaryContainer: {
    gap: heightToDp(1.5),
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  summaryValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: heightToDp(1.5),
    marginTop: heightToDp(1),
  },
  totalLabel: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  totalValue: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  addressContainer: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  addressName: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  addressText: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
  },
  locationContainer: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  locationText: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  deliveryPerson: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  notesText: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 20,
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  refundedBadge: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "600",
    fontFamily: "Poppins",
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.3),
    borderRadius: widthToDp(1),
    marginLeft: widthToDp(1.5),
  },
  refundedQuantity: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "500",
    fontFamily: "Poppins",
    marginLeft: widthToDp(2),
  },
  refundInfo: {
    marginTop: heightToDp(1),
    padding: widthToDp(3),
    borderRadius: widthToDp(2),
  },
  refundRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(0.5),
  },
  finalAmountRow: {
    borderTopWidth: 1,
    paddingTop: heightToDp(0.5),
    marginTop: heightToDp(0.5),
    marginBottom: 0,
  },
  refundLabel: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  refundValue: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  finalAmountLabel: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  finalAmountValue: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  refundedItemsContainer: {
    marginTop: heightToDp(1),
    paddingTop: heightToDp(1),
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  refundedItemsLabel: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.8),
  },
  refundedItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(0.8),
    paddingVertical: heightToDp(0.3),
  },
  refundedItemName: {
    flex: 1,
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    marginRight: widthToDp(2),
  },
  refundedItemDetails: {
    fontSize: widthToDp(3.2), // 12px
    fontFamily: "Poppins",
    fontWeight: "400",
    marginTop: heightToDp(0.2),
  },
  refundedItemAmount: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
