import { imagePath } from "@/assets/images/imagepath";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cancelOrder, fetchUserOrders } from "@/src/actions/ordersActions";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import {
  getOrderItemPrice,
  getOrderItemTotal,
} from "@/src/utils/orderPriceUtils";
import { isOrderEligibleForRefund } from "@/src/utils/refundUtils";
import { toSupabaseThumbnailUrl } from "@/src/utils/supabaseImage";
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  RefreshControl,
  Image as RNImage,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

interface OrderStatus {
  id: string;
  title: string;
  location: string; // Will contain description if available, fallback to location
  description?: string; // Add description field
  isCompleted: boolean;
  isActive: boolean;
  createdAt: string; // Add timestamp for sorting
}

interface DeliveryPerson {
  name: string;
  role: string;
  avatar: any;
  phone: string;
}

// Default coordinates for Dubai
const defaultCoordinates = {
  latitude: 25.2048,
  longitude: 55.2708,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

// Helper function to format status title
const formatStatusTitle = (status: string): string => {
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
};

export default function TrackMyOrderScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { orders, loading } = useAppSelector((state) => state.orders);
  const { userProfile } = useUserProfile();
  const params = useLocalSearchParams();
  const orderId = params.orderId as string;
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Bottom sheet ref and snap points
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["40%", "75%", "95%"], []);

  // Find the specific order
  const order = useMemo(() => {
    return orders.find((o) => o.id === orderId);
  }, [orders, orderId]);

  // Generate order statuses based on status_history from database
  const orderStatuses = useMemo((): OrderStatus[] => {
    if (!order) return [];

    // Get status history from order (already sorted by created_at in ascending order from fetchUserOrders)
    const statusHistory = order.status_history || [];

    // If status_history exists and has entries, build from it
    if (statusHistory.length > 0) {
      return statusHistory.map((historyEntry, index) => {
        // Use description as primary, fallback to location, then to formatted status name
        const locationText =
          historyEntry.description ||
          historyEntry.location ||
          formatStatusTitle(historyEntry.status) ||
          "Location not available";

        return {
          id: historyEntry.id,
          title: formatStatusTitle(historyEntry.status),
          location: locationText,
          description: historyEntry.description,
          isCompleted: index < statusHistory.length - 1, // All except the last one are completed
          isActive: index === statusHistory.length - 1, // The most recent one is active
          createdAt: historyEntry.created_at,
        };
      });
    }

    // Fallback: If no status_history, show current order status as a single entry
    const fallbackLocation =
      order.current_location ||
      order.delivery_address?.full_address ||
      order.delivery_address_full ||
      formatStatusTitle(order.status) ||
      "Location not available";

    return [
      {
        id: order.id || "fallback",
        title: formatStatusTitle(order.status),
        location: fallbackLocation,
        description: undefined,
        isCompleted: false,
        isActive: true, // Single entry is always active
        createdAt: order.created_at,
      },
    ];
  }, [order]);

  // Get delivery person info directly from order data
  const deliveryPerson = useMemo((): DeliveryPerson | null => {
    if (!order || !order.delivery_person_id) {
      console.log("No order or delivery_person_id:", {
        order: !!order,
        delivery_person_id: order?.delivery_person_id,
      });
      return null;
    }

    console.log("Order has driver data:", {
      delivery_person_id: order.delivery_person_id,
      delivery_person_name: order.delivery_person_name,
      delivery_person_phone: order.delivery_person_phone,
    });

    // Use driver data directly from the order
    return {
      name: order.delivery_person_name || "Unknown Driver",
      role: "Delivery Driver",
      avatar: imagePath.UserIcon, // Default avatar since we don't have profile photo in orders table
      phone: order.delivery_person_phone || "N/A",
    };
  }, [order]);

  // Get map coordinates from delivery address or use default
  const mapCoordinates = useMemo(() => {
    // Prioritize delivery address coordinates (snapshot fields first, then from delivery_address object)
    if (order?.delivery_address_latitude && order?.delivery_address_longitude) {
      return {
        latitude: order.delivery_address_latitude,
        longitude: order.delivery_address_longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    if (
      order?.delivery_address?.latitude &&
      order?.delivery_address?.longitude
    ) {
      return {
        latitude: order.delivery_address.latitude,
        longitude: order.delivery_address.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    // Fall back to current location if delivery address coordinates aren't available
    if (order?.current_latitude && order?.current_longitude) {
      return {
        latitude: order.current_latitude,
        longitude: order.current_longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    return defaultCoordinates;
  }, [order]);

  useEffect(() => {
    if (!orders.length) {
      dispatch(fetchUserOrders());
    }
  }, [dispatch, orders.length]);

  // No need to fetch driver data since it's already in the order

  const handleBackPress = () => {
    router.back();
  };

  const handleNotificationPress = () => {
    console.log("Notification pressed");
    router.push("/notifications");
  };

  const handleCallDeliveryPerson = () => {
    if (deliveryPerson) {
      console.log("Call delivery person:", deliveryPerson.phone);
      // You can implement actual calling functionality here
      // For example, using Linking to open the phone app
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      console.log("Refreshing order data...");
      await dispatch(fetchUserOrders()).unwrap();
      console.log("Order data refreshed");
    } catch (error) {
      console.error("Error refreshing order:", error);
    } finally {
      setRefreshing(false);
    }
  };

  // Determine if user is a customer
  const isCustomer = useMemo(
    () =>
      userProfile?.user_type === "customer" || userProfile?.is_client === true,
    [userProfile?.user_type, userProfile?.is_client],
  );

  const handleRequestRefund = () => {
    if (!order) return;
    router.push(`/requestRefund?orderId=${order.id}`);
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
              await dispatch(fetchUserOrders()).unwrap();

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

  const handleProductPress = (productId: string) => {
    router.push({
      pathname: "/productDetail",
      params: { productId },
    });
  };

  // Bottom sheet handlers
  const handleSheetChanges = useCallback((index: number) => {
    console.log("handleSheetChanges", index);
  }, []);

  const handleClosePress = useCallback(() => {
    bottomSheetRef.current?.close();
  }, []);

  const renderStatusItem = (status: OrderStatus) => (
    <View key={status.id} style={styles.statusItem}>
      <View style={styles.statusRadioContainer}>
        <View
          style={[
            styles.statusRadio,
            {
              borderColor: status.isCompleted
                ? colors.primary
                : colors.lightGray,
            },
          ]}
        >
          {status.isCompleted && (
            <View
              style={[
                styles.statusRadioInner,
                { backgroundColor: colors.primary },
              ]}
            />
          )}
        </View>
      </View>
      <View style={styles.statusContent}>
        <Text style={[styles.statusTitle, { color: colors.darkText }]}>
          {status.title}
        </Text>
        <Text style={[styles.statusLocation, { color: colors.secondaryText }]}>
          {status.location}
        </Text>
      </View>
    </View>
  );

  // Loading state
  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.container}>
          <View style={styles.header}>
            <BackButton />
            <Text style={[styles.headerTitle, { color: colors.darkText }]}>
              Track Order
            </Text>
            <View style={styles.notificationButton} />
          </View>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
              Loading order details...
            </Text>
          </View>
        </ThemedView>
      </SafeAreaView>
    );
  }

  // Order not found
  if (!order) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.container}>
          <View style={styles.header}>
            <BackButton />
            <Text style={[styles.headerTitle, { color: colors.darkText }]}>
              Track Order
            </Text>
            <View style={styles.notificationButton} />
          </View>
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              Order not found
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={() => dispatch(fetchUserOrders())}
            >
              <Text
                style={[styles.retryButtonText, { color: colors.buttonText }]}
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        </ThemedView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton />

          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            Track Order
          </Text>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={handleNotificationPress}
          >
            <RNImage
              source={imagePath.notificationIcon}
              style={styles.notificationIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Order Info */}
        <View style={styles.orderInfoContainer}>
          <Text style={[styles.orderNumber, { color: colors.darkText }]}>
            Order #{order.order_id || order.order_number}
          </Text>
          {/* {order.order_items && order.order_items.length > 0 && (
            <View style={styles.orderItemsContainer}>
              {order.order_items.map((item) => (
                <View key={item.id} style={styles.orderItemRow}>
                  <Text
                    style={[styles.orderItemName, { color: colors.darkText }]}
                    numberOfLines={1}
                  >
                    {item.product_name}
                  </Text>
                  {item.sku && (
                    <Text
                      style={[
                        styles.orderItemSku,
                        { color: colors.secondaryText },
                      ]}
                    >
                      SKU: {item.sku}
                    </Text>
                  )}
                  <Text
                    style={[
                      styles.orderItemQuantity,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Qty: {item.quantity}
                  </Text>
                </View>
              ))}
            </View>
          )} */}
          {order.delivery_person_id && (
            <View>
              <Text
                style={[styles.trackingNumber, { color: colors.secondaryText }]}
              >
                Driver Name: {order.delivery_person_name}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (order.delivery_person_phone) {
                    const phoneNumber = order.delivery_person_phone.replace(
                      /[^\d+]/g,
                      "",
                    );
                    Linking.openURL(`tel:${phoneNumber}`);
                  }
                }}
                disabled={!order.delivery_person_phone}
              >
                <Text
                  style={[
                    styles.trackingNumber,
                    {
                      color: order.delivery_person_phone
                        ? colors.primary
                        : colors.secondaryText,
                      textDecorationLine: order.delivery_person_phone
                        ? "underline"
                        : "none",
                    },
                  ]}
                >
                  Driver Phone: {order.delivery_person_phone || "N/A"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Map Section */}
        <View style={styles.mapContainer}>
          <MapView
            provider={
              Platform.OS === "ios" ? PROVIDER_DEFAULT : PROVIDER_GOOGLE
            }
            style={styles.map}
            initialRegion={mapCoordinates}
            region={mapCoordinates}
            showsUserLocation={true}
            showsMyLocationButton={true}
          >
            {/* Delivery address marker */}
            <Marker
              coordinate={{
                latitude: mapCoordinates.latitude,
                longitude: mapCoordinates.longitude,
              }}
              title={
                order.delivery_address?.name ||
                order.delivery_address_name ||
                "Delivery Address"
              }
              description={
                order.delivery_address?.full_address ||
                order.delivery_address_full ||
                order.current_location ||
                "Customer delivery address"
              }
            />
          </MapView>
        </View>

        {/* Bottom Sheet */}
        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          onChange={handleSheetChanges}
          enablePanDownToClose={false}
          backgroundStyle={{ backgroundColor: colors.background }}
        >
          <BottomSheetScrollView
            style={styles.bottomSheetContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
                title="Pull to refresh"
                titleColor={colors.secondaryText}
              />
            }
          >
            {/* Order Status Header */}
            <View style={styles.statusHeader}>
              <Text
                style={[styles.statusHeaderTitle, { color: colors.darkText }]}
              >
                Order Status
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClosePress}
              >
                <RNImage
                  source={imagePath.cancelCircleIcon}
                  style={styles.closeIcon}
                />
              </TouchableOpacity>
            </View>

            <View
              style={[styles.divider, { backgroundColor: colors.dividerColor }]}
            />

            {/* Status Timeline */}
            <View style={styles.statusTimeline}>
              {orderStatuses.map((status, index) => (
                <View key={status.id}>
                  {renderStatusItem(status)}
                  {index < orderStatuses.length - 1 && (
                    <View
                      style={[
                        styles.timelineLine,
                        {
                          backgroundColor: status.isCompleted
                            ? colors.primary
                            : colors.lightGray,
                        },
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>

            {/* Order Items Section */}
            {order?.order_items && order.order_items.length > 0 && (
              <>
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.dividerColor },
                  ]}
                />
                <View style={styles.orderItemsSection}>
                  <Text
                    style={[
                      styles.orderItemsSectionTitle,
                      { color: colors.darkText },
                    ]}
                  >
                    Order Items
                  </Text>
                  {order.order_items.map((item) => {
                    const productImageUrl =
                      item.product_image_urls &&
                      item.product_image_urls.length > 0
                        ? item.product_image_urls[0]
                        : null;

                    // Check if item is refunded
                    const refundRequest = (order as any).refund_request;
                    const refundedItemIds = new Set(
                      refundRequest?.refund_request_items?.map(
                        (ri: any) => ri.order_item_id,
                      ) || [],
                    );
                    const refundedItemsMap = new Map<string, number>();
                    refundRequest?.refund_request_items?.forEach((ri: any) => {
                      refundedItemsMap.set(ri.order_item_id, ri.quantity);
                    });

                    const isRefunded = refundedItemIds.has(item.id);
                    const refundedQty = refundedItemsMap.get(item.id) || 0;
                    const isPartiallyRefunded =
                      refundedQty > 0 && refundedQty < item.quantity;

                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.itemCard,
                          { borderColor: colors.borderColor },
                        ]}
                        onPress={() => handleProductPress(item.product_id)}
                        activeOpacity={0.7}
                      >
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
                            </View>
                            <Text
                              style={[
                                styles.itemPrice,
                                { color: colors.primary },
                              ]}
                            >
                              {formatCurrency(
                                getOrderItemPrice(item, isCustomer),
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
                            style={[
                              styles.itemTotal,
                              { color: colors.darkText },
                            ]}
                          >
                            Total:{" "}
                            {formatCurrency(
                              getOrderItemTotal(item, isCustomer),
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
                          {item.product_weight && (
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
                          {item.product_dimensions && (
                            <Text
                              style={[
                                styles.itemMeta,
                                { color: colors.secondaryText },
                              ]}
                            >
                              Dimensions: {item.product_dimensions.length} x{" "}
                              {item.product_dimensions.width} x{" "}
                              {item.product_dimensions.height}{" "}
                              {item.product_dimensions.unit}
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
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Price Breakdown Section */}
            <View
              style={[styles.divider, { backgroundColor: colors.dividerColor }]}
            />
            <View style={styles.pricingBreakdownContainer}>
              <Text
                style={[
                  styles.pricingBreakdownTitle,
                  { color: colors.darkText },
                ]}
              >
                Price Breakdown
              </Text>
              <View style={styles.pricingBreakdownContent}>
                {/* Subtotal */}
                <View style={styles.pricingBreakdownRow}>
                  <Text
                    style={[
                      styles.pricingBreakdownLabel,
                      { color: colors.darkText },
                    ]}
                  >
                    Subtotal
                  </Text>
                  <Text
                    style={[
                      styles.pricingBreakdownValue,
                      { color: colors.darkText },
                    ]}
                  >
                    {formatCurrency(order.subtotal)}
                  </Text>
                </View>

                {/* Base Delivery Fee */}
                {order.base_delivery_fee !== undefined &&
                  order.base_delivery_fee > 0 && (
                    <View style={styles.pricingBreakdownRow}>
                      <Text
                        style={[
                          styles.pricingBreakdownLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Base Delivery Fee
                      </Text>
                      <Text
                        style={[
                          styles.pricingBreakdownValue,
                          { color: colors.darkText },
                        ]}
                      >
                        {formatCurrency(order.base_delivery_fee)}
                      </Text>
                    </View>
                  )}

                {/* Urgent Delivery Fee */}
                {order.urgent_delivery_fee !== undefined &&
                  order.urgent_delivery_fee > 0 && (
                    <View style={styles.pricingBreakdownRow}>
                      <Text
                        style={[
                          styles.pricingBreakdownLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Urgent Delivery Fee
                      </Text>
                      <Text
                        style={[
                          styles.pricingBreakdownValue,
                          { color: colors.darkText },
                        ]}
                      >
                        {formatCurrency(order.urgent_delivery_fee)}
                      </Text>
                    </View>
                  )}

                {/* Delivery Fee (if base and urgent are not shown separately, or as total) */}
                {order.delivery_fee !== undefined &&
                  order.delivery_fee > 0 &&
                  (!order.base_delivery_fee || order.base_delivery_fee === 0) &&
                  (!order.urgent_delivery_fee ||
                    order.urgent_delivery_fee === 0) && (
                    <View style={styles.pricingBreakdownRow}>
                      <Text
                        style={[
                          styles.pricingBreakdownLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Delivery Fee
                      </Text>
                      <Text
                        style={[
                          styles.pricingBreakdownValue,
                          { color: colors.darkText },
                        ]}
                      >
                        {formatCurrency(order.delivery_fee)}
                      </Text>
                    </View>
                  )}

                {/* Platform Fee */}
                {order.platform_fee !== undefined && order.platform_fee > 0 && (
                  <View style={styles.pricingBreakdownRow}>
                    <Text
                      style={[
                        styles.pricingBreakdownLabel,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Platform Fee
                    </Text>
                    <Text
                      style={[
                        styles.pricingBreakdownValue,
                        { color: colors.darkText },
                      ]}
                    >
                      {formatCurrency(order.platform_fee)}
                    </Text>
                  </View>
                )}

                {/* Promo Discount */}
                {order.promo_discount !== undefined &&
                  order.promo_discount > 0 && (
                    <View style={styles.pricingBreakdownRow}>
                      <Text
                        style={[
                          styles.pricingBreakdownLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Promo Discount
                      </Text>
                      <Text
                        style={[
                          styles.pricingBreakdownValue,
                          { color: colors.danger },
                        ]}
                      >
                        -{formatCurrency(order.promo_discount)}
                      </Text>
                    </View>
                  )}

                {/* Promo Delivery Discount */}
                {order.promo_delivery_discount !== undefined &&
                  order.promo_delivery_discount > 0 && (
                    <View style={styles.pricingBreakdownRow}>
                      <Text
                        style={[
                          styles.pricingBreakdownLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Delivery Discount
                      </Text>
                      <Text
                        style={[
                          styles.pricingBreakdownValue,
                          { color: colors.danger },
                        ]}
                      >
                        -{formatCurrency(order.promo_delivery_discount)}
                      </Text>
                    </View>
                  )}

                {/* Discount */}
                {order.discount !== undefined && order.discount > 0 && (
                  <View style={styles.pricingBreakdownRow}>
                    <Text
                      style={[
                        styles.pricingBreakdownLabel,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Discount
                    </Text>
                    <Text
                      style={[
                        styles.pricingBreakdownValue,
                        { color: colors.danger },
                      ]}
                    >
                      -{formatCurrency(order.discount)}
                    </Text>
                  </View>
                )}

                {/* Total Amount */}
                <View
                  style={[
                    styles.pricingBreakdownTotalRow,
                    { borderTopColor: colors.dividerColor },
                  ]}
                >
                  <Text
                    style={[
                      styles.pricingBreakdownTotalLabel,
                      { color: colors.darkText },
                    ]}
                  >
                    Total
                  </Text>
                  <Text
                    style={[
                      styles.pricingBreakdownTotalValue,
                      { color: colors.primary },
                    ]}
                  >
                    {formatCurrency(order.total_amount)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Refund Button (for completed orders within 7 days) */}
            {isCustomer &&
              order &&
              order.status === "completed" &&
              isOrderEligibleForRefund(order.completed_at) && (
                <>
                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: colors.dividerColor },
                    ]}
                  />
                  <View style={styles.cancelButtonContainer}>
                    <CustomButton
                      title="Request Refund"
                      variant="danger"
                      onPress={handleRequestRefund}
                      containerStyle={styles.cancelButton}
                    />
                  </View>
                </>
              )}

            {/* Cancel Order Button (for customers only) */}
            {isCustomer &&
              order &&
              [
                "pending",
                "ongoing",
                "packing",
                "picked",
                "assigning_delivery",
              ].includes(order.status) && (
                <>
                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: colors.dividerColor },
                    ]}
                  />
                  <View style={styles.cancelButtonContainer}>
                    <CustomButton
                      title="Cancel Order"
                      variant="danger"
                      onPress={handleCancelOrder}
                      loading={cancelling}
                      containerStyle={styles.cancelButton}
                    />
                  </View>
                </>
              )}

            {/* Delivery Person - Only show if driver is assigned */}
            {order?.delivery_person_id && deliveryPerson && (
              <>
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.dividerColor },
                  ]}
                />

                <View style={styles.deliveryPersonContainer}>
                  <RNImage
                    source={deliveryPerson.avatar}
                    style={styles.deliveryAvatar}
                  />
                  <View style={styles.deliveryInfo}>
                    <Text
                      style={[styles.deliveryName, { color: colors.darkText }]}
                    >
                      {deliveryPerson.name}
                    </Text>
                    <Text
                      style={[
                        styles.deliveryRole,
                        { color: colors.secondaryText },
                      ]}
                    >
                      {deliveryPerson.role}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.callButton,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={handleCallDeliveryPerson}
                  >
                    <RNImage
                      source={imagePath.notificationIcon}
                      style={styles.callIcon}
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}
            <View style={{ marginTop: 20 }} />
          </BottomSheetScrollView>
        </BottomSheet>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginTop: heightToDp(2),
  },
  backButton: {
    width: widthToDp(11),
    height: widthToDp(11),
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
  },
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  notificationButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  notificationIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
  },
  mapContainer: {
    height: heightToDp(60),
    marginTop: heightToDp(2),
  },
  map: {
    flex: 1,
  },
  bottomSheetContent: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
    paddingBottom: heightToDp(5),
  },
  statusHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(2),
  },
  statusHeaderTitle: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  closeButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  divider: {
    height: 1,
    marginVertical: heightToDp(2),
  },
  statusTimeline: {
    marginBottom: heightToDp(1),
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: heightToDp(2),
  },
  statusRadioContainer: {
    marginRight: widthToDp(2),
    marginTop: heightToDp(0.5),
  },
  statusRadio: {
    width: widthToDp(5),
    height: widthToDp(5),
    borderRadius: widthToDp(2.5),
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  statusRadioInner: {
    width: widthToDp(3),
    height: widthToDp(3),
    borderRadius: widthToDp(1.5),
  },
  statusContent: {
    flex: 1,
  },
  statusTitle: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  statusLocation: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  timelineLine: {
    width: 2,
    height: heightToDp(4),
    marginLeft: widthToDp(2.5),
    marginBottom: heightToDp(2),
  },
  deliveryPersonContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: heightToDp(2),
  },
  deliveryAvatar: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: widthToDp(6),
    marginRight: widthToDp(3),
  },
  deliveryInfo: {
    flex: 1,
  },
  deliveryName: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  deliveryRole: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  callButton: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  callIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
    tintColor: Colors.light.buttonText,
  },
  closeIcon: {
    width: widthToDp(4),
    height: widthToDp(4),
    tintColor: "#323135",
  },
  cancelButtonContainer: {
    marginTop: heightToDp(2),
    marginBottom: heightToDp(1),
  },
  cancelButton: {
    width: "100%",
  },
  orderItemsSection: {
    marginTop: heightToDp(1),
    marginBottom: heightToDp(1),
  },
  orderItemsSectionTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  orderItemCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    marginBottom: heightToDp(1.5),
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  orderItemContent: {
    gap: heightToDp(0.5),
  },
  orderItemCardName: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  orderItemCardDetails: {
    flexDirection: "row",
    gap: widthToDp(3),
    marginBottom: heightToDp(0.5),
  },
  orderItemCardSku: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  orderItemCardQuantity: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  orderItemCardPrice: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
  itemCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: widthToDp(3),
    borderWidth: 1,
    marginBottom: heightToDp(2),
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
    marginTop: heightToDp(0.5),
  },
  variantText: {
    fontSize: widthToDp(3),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  refundedBadge: {
    fontSize: widthToDp(2.67),
    fontWeight: "600",
    fontFamily: "Poppins",
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.3),
    borderRadius: widthToDp(1),
    marginLeft: widthToDp(1.5),
  },
  refundedQuantity: {
    fontSize: widthToDp(2.67),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginLeft: widthToDp(2),
  },
  orderInfoContainer: {
    paddingHorizontal: widthToDp(5),
    marginTop: heightToDp(2),
  },
  orderNumber: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  trackingNumber: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  orderItemsContainer: {
    marginTop: heightToDp(1),
  },
  orderItemRow: {
    marginBottom: heightToDp(0.5),
  },
  orderItemName: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  orderItemSku: {
    fontSize: widthToDp(3),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  orderItemQuantity: {
    fontSize: widthToDp(3),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  moreItemsText: {
    fontSize: widthToDp(3),
    fontWeight: "400",
    fontFamily: "Poppins",
    fontStyle: "italic",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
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
    paddingVertical: heightToDp(10),
  },
  errorText: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  retryButton: {
    width: widthToDp(40),
    height: heightToDp(10),
    borderRadius: widthToDp(5),
    justifyContent: "center",
    alignItems: "center",
  },
  retryButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  pricingBreakdownContainer: {
    marginTop: heightToDp(1),
    marginBottom: heightToDp(1),
  },
  pricingBreakdownTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  pricingBreakdownContent: {
    gap: heightToDp(1.5),
  },
  pricingBreakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pricingBreakdownLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  pricingBreakdownValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  pricingBreakdownTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: heightToDp(1.5),
    marginTop: heightToDp(1),
  },
  pricingBreakdownTotalLabel: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  pricingBreakdownTotalValue: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
});
