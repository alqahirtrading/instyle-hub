import { imagePath } from "@/assets/images/imagepath";
import { OrderCardSkeleton } from "@/components/skeletons";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import supabase from "../constants/supabase";
import { fetchUserOrdersPaginated } from "../src/actions/ordersActions";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { Order } from "../src/types/orders";
import { getOrderItemPrice } from "../src/utils/orderPriceUtils";
import { isOrderEligibleForRefund } from "../src/utils/refundUtils";

export default function MyOrdersScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { userProfile } = useUserProfile();
  const [selectedTab, setSelectedTab] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [showProductModal, setShowProductModal] = useState(false);
  const [orderItemsToShow, setOrderItemsToShow] = useState<Order | null>(null);
  const [refundAvailable, setRefundAvailable] = useState(false);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["50%", "75%"], []);

  const handleDismissBottomSheet = useCallback(() => {
    setOrderItemsToShow(null);
  }, []);

  // Determine if user is a customer
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;

  // Get orders from Redux store
  const { orders, loading, loadingMore, hasMore, currentPage, error } =
    useAppSelector((state) => state.orders);

  const tabs = ["Ongoing", "Completed"];

  // Track if we've successfully loaded orders at least once
  useEffect(() => {
    if (orders.length > 0 && !hasLoadedOnce) {
      setHasLoadedOnce(true);
    }
  }, [orders.length, hasLoadedOnce]);

  // Fetch first page of orders on component mount
  useEffect(() => {
    if (userProfile) {
      dispatch(
        fetchUserOrdersPaginated({
          page: 1,
          pageSize: 10,
        })
      );
    }
  }, [dispatch, userProfile]);

  const fetchRefundAvailable = useCallback(async () => {
    const { data } = await supabase
      .from("refund_available")
      .select("value")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setRefundAvailable(data?.value === true);
  }, []);

  useEffect(() => {
    fetchRefundAvailable();
  }, [fetchRefundAvailable]);

  const handleBackPress = () => {
    router.back();
  };

  const handleNotificationPress = () => {
    // Handle notification press
    console.log("Notification pressed");
    router.push("/notifications");
  };

  const handleWriteReview = (order: Order) => {
    setSelectedOrder(order);
    setShowProductModal(true);
  };

  const handleProductSelect = (orderId: string, productId: string) => {
    setShowProductModal(false);
    router.push(
      `/writeReview?orderId=${orderId}&productId=${productId}` as any
    );
  };

  const handleTrackOrder = (orderId: string) => {
    // Navigate to track order screen
    router.push(`/trackMyOrder?orderId=${orderId}`);
  };

  const handleRequestRefund = (orderId: string) => {
    router.push(`/requestRefund?orderId=${orderId}`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        dispatch(
          fetchUserOrdersPaginated({
            page: 1,
            pageSize: 10,
          })
        ).unwrap(),
        fetchRefundAvailable(),
      ]);
    } catch (error) {
      console.error("Error refreshing orders:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      dispatch(
        fetchUserOrdersPaginated({
          page: currentPage + 1,
          pageSize: 10,
        })
      );
    }
  };

  // Sort orders so newest appear first
  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    [orders]
  );

  // Filter orders based on selected tab (from sorted list)
  const getFilteredOrders = () => {
    if (selectedTab === 0) {
      // Ongoing tab: show active orders (not completed or cancelled)
      // This includes: pending, ongoing, packing, picked, in_transit, assigning_delivery
      const ongoingStatuses = [
        "pending",
        "ongoing",
        "packing",
        "picked",
        "in_transit",
        "assigning_delivery",
      ];
      const ongoingOrders = sortedOrders.filter((order) =>
        ongoingStatuses.includes(order.status)
      );
      console.log("Ongoing orders count:", ongoingOrders.length);
      return ongoingOrders;
    } else {
      // Completed tab: show completed orders and refunded orders
      const completedStatuses = [
        "completed",
        "refund_in_progress",
        "refund_approved",
        "refund_rejected",
      ];
      const completedOrders = sortedOrders.filter((order) =>
        completedStatuses.includes(order.status)
      );
      console.log("Completed orders count:", completedOrders.length);
      return completedOrders;
    }
  };

  const filteredOrders = getFilteredOrders();

  const renderOrderCard = (order: Order) => (
    <View key={order.id} style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <Text
          numberOfLines={1}
          style={[styles.orderNumber, { color: colors.text }]}
        >
          Order #{order.order_id || order.order_number}
        </Text>
        <View
          style={[
            styles.statusContainer,
            { backgroundColor: colors.primary + "15" },
          ]}
        >
          <Text style={[styles.orderStatus, { color: colors.primary }]}>
            {order.status.charAt(0).toUpperCase() +
              order.status.slice(1).replace("_", " ")}
          </Text>
        </View>
      </View>

      <View style={styles.orderDetails}>
        <Text style={[styles.orderDate, { color: colors.secondaryText }]}>
          {new Date(order.created_at).toLocaleDateString()}
        </Text>
        <Text style={[styles.orderTotal, { color: colors.text }]}>
          Total: {formatCurrency(order.total_amount)}
        </Text>
      </View>

      {order.order_items &&
        order.order_items.length > 0 &&
        (() => {
          const refundedItemIds = new Set(
            order.refund_request?.refund_request_items?.map(
              (ri) => ri.order_item_id
            ) ?? []
          );
          const refundedItemsMap = new Map(
            order.refund_request?.refund_request_items?.map((ri) => [
              ri.order_item_id,
              ri.quantity,
            ]) ?? []
          );
          return (
            <View style={styles.orderItems}>
              {order.order_items.slice(0, 2).map((item) => {
                const isRefunded = refundedItemIds.has(item.id);
                const refundedQty = refundedItemsMap.get(item.id) ?? 0;
                const isPartiallyRefunded =
                  refundedQty > 0 && refundedQty < item.quantity;
                const isRefundedOrPartial = isRefunded || isPartiallyRefunded;
                return (
                  <View key={item.id} style={styles.orderItem}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.itemName,
                          {
                            color: isRefundedOrPartial
                              ? colors.secondaryText
                              : colors.text,
                            textDecorationLine: isRefundedOrPartial
                              ? "line-through"
                              : "none",
                          },
                        ]}
                      >
                        {item.product_name}
                      </Text>
                      {item.sku && (
                        <Text
                          style={[
                            styles.itemSku,
                            {
                              color: colors.secondaryText,
                              textDecorationLine: isRefundedOrPartial
                                ? "line-through"
                                : "none",
                            },
                          ]}
                        >
                          SKU: {item.sku}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.itemQuantity,
                        {
                          color: isRefundedOrPartial
                            ? colors.secondaryText
                            : colors.secondaryText,
                          textDecorationLine: isRefundedOrPartial
                            ? "line-through"
                            : "none",
                        },
                      ]}
                    >
                      Qty: {item.quantity}
                    </Text>
                  </View>
                );
              })}
              {order.order_items.length > 2 && (
                <Pressable
                  onPress={() => {
                    setOrderItemsToShow(order);
                    bottomSheetModalRef.current?.present();
                  }}
                >
                  <Text style={[styles.moreItems, { color: colors.primary }]}>
                    +{order.order_items.length - 2} more items
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })()}
      {order.status === "completed" || order.status === "refund_approved" ? (
        <View style={styles.actionButtonsContainer}>
          {order.status === "completed" &&
            refundAvailable &&
            isOrderEligibleForRefund(order.completed_at) && (
              <TouchableOpacity
                style={[
                  styles.refundButton,
                  { backgroundColor: colors.danger },
                ]}
                onPress={() => handleRequestRefund(order.id)}
              >
                <Text
                  style={[
                    styles.refundButtonText,
                    { color: colors.buttonText },
                  ]}
                >
                  Request Refund
                </Text>
              </TouchableOpacity>
            )}
          <TouchableOpacity
            style={[styles.trackButton, { backgroundColor: colors.primary }]}
            onPress={() => handleWriteReview(order)}
          >
            <Text
              style={[styles.trackButtonText, { color: colors.buttonText }]}
            >
              Write a review
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.trackButton, { backgroundColor: colors.primary }]}
          onPress={() => handleTrackOrder(order.id)}
        >
          <Text style={[styles.trackButtonText, { color: colors.buttonText }]}>
            Track Order
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton />

          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            My Orders
          </Text>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={handleNotificationPress}
          >
            <Image
              source={imagePath.notificationIcon}
              style={styles.notificationIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Segmented Control */}
        <View
          style={[
            styles.segmentedControl,
            { backgroundColor: colors.primaryLight },
          ]}
        >
          {tabs.map((tab, index) => (
            <Pressable
              key={index}
              style={[
                styles.tabButton,
                selectedTab === index && [
                  styles.selectedTab,
                  { backgroundColor: colors.background },
                ],
              ]}
              onPress={() => setSelectedTab(index)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: colors.darkText },
                  selectedTab === index && [
                    styles.selectedTabText,
                    { color: colors.primary },
                  ],
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Orders List */}
        {!hasLoadedOnce && loading && !loadingMore && orders.length === 0 ? (
          <View style={styles.skeletonContainer}>
            {[1, 2, 3].map((i) => (
              <OrderCardSkeleton key={i} />
            ))}
          </View>
        ) : error && !error.includes('{"') ? (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {error === "Failed to fetch orders (paginated)"
                ? "Failed to fetch orders"
                : error}
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={() =>
                dispatch(
                  fetchUserOrdersPaginated({
                    page: 1,
                    pageSize: 10,
                  })
                )
              }
            >
              <Text
                style={[styles.retryButtonText, { color: colors.buttonText }]}
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : filteredOrders.length === 0 && !refreshing ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              {selectedTab === 0
                ? "No ongoing orders found"
                : "No completed orders found"}
            </Text>
          </View>
        ) : (
          <FlatList
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            data={filteredOrders}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => renderOrderCard(item)}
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
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.1}
            ListFooterComponent={
              loadingMore && hasMore ? (
                <View style={styles.loadingMoreContainer}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text
                    style={[
                      styles.loadingMoreText,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Loading more orders...
                  </Text>
                </View>
              ) : null
            }
          />
        )}
      </ThemedView>

      {/* Product Selection Modal */}
      <Modal
        visible={showProductModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowProductModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.background },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.darkText }]}>
                Select a product to review
              </Text>
              <TouchableOpacity
                onPress={() => setShowProductModal(false)}
                style={styles.closeButton}
              >
                <Text
                  style={[styles.closeButtonText, { color: colors.primary }]}
                >
                  ✕
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.productList}>
              {(() => {
                const refundedItemIds = new Set(
                  selectedOrder?.refund_request?.refund_request_items?.map(
                    (ri) => ri.order_item_id
                  ) ?? []
                );
                const refundedItemsMap = new Map(
                  selectedOrder?.refund_request?.refund_request_items?.map(
                    (ri) => [ri.order_item_id, ri.quantity]
                  ) ?? []
                );
                return selectedOrder?.order_items?.map((item) => {
                  const isRefunded = refundedItemIds.has(item.id);
                  const refundedQty = refundedItemsMap.get(item.id) ?? 0;
                  const isPartiallyRefunded =
                    refundedQty > 0 && refundedQty < item.quantity;
                  const isRefundedOrPartial = isRefunded || isPartiallyRefunded;
                  // Disable selection for fully refunded items
                  const isDisabled = isRefunded;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.productItem,
                        isDisabled && { opacity: 0.5 },
                      ]}
                      onPress={() => {
                        if (!isDisabled) {
                          handleProductSelect(
                            selectedOrder.id,
                            item.product_id
                          );
                        }
                      }}
                      disabled={isDisabled}
                    >
                      <View style={styles.productInfo}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            flexWrap: "wrap",
                          }}
                        >
                          <Text
                            style={[
                              styles.productName,
                              {
                                color: isRefundedOrPartial
                                  ? colors.secondaryText
                                  : colors.text,
                                textDecorationLine: isRefundedOrPartial
                                  ? "line-through"
                                  : "none",
                              },
                            ]}
                          >
                            {item.product_name}
                          </Text>
                          {isRefunded && (
                            <View
                              style={[
                                styles.refundedBadge,
                                {
                                  backgroundColor: colors.danger + "20",
                                  marginLeft: widthToDp(2),
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.refundedBadgeText,
                                  { color: colors.danger },
                                ]}
                              >
                                Refunded
                              </Text>
                            </View>
                          )}
                        </View>
                        {item.sku && (
                          <Text
                            style={[
                              styles.itemSku,
                              {
                                color: colors.secondaryText,
                                textDecorationLine: isRefundedOrPartial
                                  ? "line-through"
                                  : "none",
                              },
                            ]}
                          >
                            SKU: {item.sku}
                          </Text>
                        )}
                        <Text
                          style={[
                            styles.productQuantity,
                            {
                              color: colors.secondaryText,
                              textDecorationLine: isRefundedOrPartial
                                ? "line-through"
                                : "none",
                            },
                          ]}
                        >
                          Qty: {item.quantity}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.productPrice,
                          {
                            color: isRefundedOrPartial
                              ? colors.secondaryText
                              : colors.primary,
                            textDecorationLine: isRefundedOrPartial
                              ? "line-through"
                              : "none",
                          },
                        ]}
                      >
                        {formatCurrency(getOrderItemPrice(item, isCustomer))}
                      </Text>
                    </TouchableOpacity>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Order Items Bottom Sheet */}
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        snapPoints={snapPoints}
        enablePanDownToClose={true}
        onDismiss={handleDismissBottomSheet}
        backgroundStyle={{ backgroundColor: colors.background }}
        handleIndicatorStyle={{ backgroundColor: colors.dividerColor }}
      >
        <BottomSheetScrollView
          style={styles.bottomSheetScrollView}
          contentContainerStyle={styles.bottomSheetScrollContent}
        >
          <View style={styles.bottomSheetHeader}>
            <Text style={[styles.bottomSheetTitle, { color: colors.darkText }]}>
              Order Items
            </Text>
            <TouchableOpacity
              onPress={() => bottomSheetModalRef.current?.dismiss()}
              style={styles.bottomSheetCloseButton}
            >
              <Text
                style={[styles.bottomSheetCloseText, { color: colors.primary }]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>
          {(() => {
            const refundedItemIds = new Set(
              orderItemsToShow?.refund_request?.refund_request_items?.map(
                (ri) => ri.order_item_id
              ) ?? []
            );
            const refundedItemsMap = new Map(
              orderItemsToShow?.refund_request?.refund_request_items?.map(
                (ri) => [ri.order_item_id, ri.quantity]
              ) ?? []
            );
            return orderItemsToShow?.order_items?.map((item) => {
              const isRefunded = refundedItemIds.has(item.id);
              const refundedQty = refundedItemsMap.get(item.id) ?? 0;
              const isPartiallyRefunded =
                refundedQty > 0 && refundedQty < item.quantity;
              const isRefundedOrPartial = isRefunded || isPartiallyRefunded;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.bottomSheetItem,
                    { borderBottomColor: colors.dividerColor },
                  ]}
                >
                  <View style={styles.bottomSheetItemInfo}>
                    <Text
                      style={[
                        styles.bottomSheetItemName,
                        {
                          color: isRefundedOrPartial
                            ? colors.secondaryText
                            : colors.darkText,
                          textDecorationLine: isRefundedOrPartial
                            ? "line-through"
                            : "none",
                        },
                      ]}
                    >
                      {item.product_name}
                    </Text>
                    {item.sku && (
                      <Text
                        style={[
                          styles.bottomSheetItemSku,
                          {
                            color: colors.secondaryText,
                            textDecorationLine: isRefundedOrPartial
                              ? "line-through"
                              : "none",
                          },
                        ]}
                      >
                        SKU: {item.sku}
                      </Text>
                    )}
                    <Text
                      style={[
                        styles.bottomSheetItemQuantity,
                        {
                          color: colors.secondaryText,
                          textDecorationLine: isRefundedOrPartial
                            ? "line-through"
                            : "none",
                        },
                      ]}
                    >
                      Quantity: {item.quantity}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.bottomSheetItemPrice,
                      {
                        color: isRefundedOrPartial
                          ? colors.secondaryText
                          : colors.primary,
                        textDecorationLine: isRefundedOrPartial
                          ? "line-through"
                          : "none",
                      },
                    ]}
                  >
                    {formatCurrency(getOrderItemPrice(item, isCustomer))}
                  </Text>
                </View>
              );
            });
          })()}
        </BottomSheetScrollView>
      </BottomSheetModal>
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
  segmentedControl: {
    flexDirection: "row",
    marginHorizontal: widthToDp(5),
    marginTop: heightToDp(2),
    borderRadius: widthToDp(3),
    padding: widthToDp(1),
    backgroundColor: "#F3F4F6",
  },
  tabButton: {
    flex: 1,
    paddingVertical: heightToDp(1.5),
    alignItems: "center",
    borderRadius: widthToDp(2.5),
    marginHorizontal: widthToDp(0.5),
  },
  selectedTab: {
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  selectedTabText: {
    fontWeight: "700",
  },
  scrollView: {
    flex: 1,
    marginTop: heightToDp(3),
  },
  scrollContent: {
    paddingBottom: heightToDp(10),
  },
  orderCard: {
    backgroundColor: "#fff",
    borderRadius: widthToDp(3),
    padding: widthToDp(5),
    marginBottom: heightToDp(2.5),
    marginHorizontal: widthToDp(1),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.04)",
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1.5),
    paddingBottom: heightToDp(1),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.06)",
  },
  orderNumber: {
    flex: 1,
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    letterSpacing: 0.5,
  },
  statusContainer: {
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(0.8),
    borderRadius: widthToDp(2),
  },
  orderStatus: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
    textTransform: "capitalize",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1.5),
    paddingVertical: heightToDp(0.5),
  },
  orderDate: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "500",
    color: "#6B7280",
  },
  orderTotal: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    color: "#1F2937",
  },
  orderItems: {
    marginBottom: heightToDp(2),
    backgroundColor: "#F9FAFB",
    borderRadius: widthToDp(2),
    padding: widthToDp(3),
  },
  orderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(0.8),
    paddingVertical: heightToDp(0.3),
  },
  itemName: {
    flex: 1,
    fontSize: widthToDp(3.8),
    fontWeight: "500",
    fontFamily: "Poppins",
    color: "#374151",
    marginRight: widthToDp(2),
  },
  itemQuantity: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    fontWeight: "600",
    color: "#6B7280",
    backgroundColor: "#E5E7EB",
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.3),
    borderRadius: widthToDp(1.5),
  },
  itemSku: {
    fontSize: widthToDp(3),
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  moreItems: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    fontWeight: "500",
    color: "#6B7280",
    textAlign: "center",
    fontStyle: "italic",
  },
  trackButton: {
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(6),
    borderRadius: widthToDp(3),
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  trackButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    letterSpacing: 0.5,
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
  },
  loadingMoreContainer: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
    justifyContent: "center",
  },
  loadingMoreText: {
    marginTop: heightToDp(1),
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
  },
  skeletonContainer: {
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  errorText: {
    fontSize: widthToDp(4.5),
    textAlign: "center",
    marginBottom: heightToDp(2),
  },
  retryButton: {
    paddingVertical: heightToDp(1.5),
    paddingHorizontal: widthToDp(4),
    borderRadius: widthToDp(2),
    alignItems: "center",
    justifyContent: "center",
  },
  retryButtonText: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "SF Pro",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  emptyText: {
    fontSize: widthToDp(4.5),
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: widthToDp(4),
    borderTopRightRadius: widthToDp(4),
    maxHeight: "75%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: widthToDp(4),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  modalTitle: {
    fontSize: widthToDp(5),
    fontWeight: "600",
    fontFamily: "SF Pro",
  },
  closeButton: {
    padding: widthToDp(1),
  },
  closeButtonText: {
    fontSize: widthToDp(6),
    fontWeight: "600",
  },
  productList: {
    padding: widthToDp(4),
  },
  productItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(3),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "SF Pro",
    marginBottom: heightToDp(0.5),
  },
  productQuantity: {
    fontSize: widthToDp(3.5),
    fontFamily: "SF Pro",
  },
  productPrice: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "SF Pro",
  },
  refundedBadge: {
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.3),
    borderRadius: widthToDp(1.5),
  },
  refundedBadgeText: {
    fontSize: widthToDp(2.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  bottomSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(5.33),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
    marginBottom: heightToDp(1),
  },
  bottomSheetTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  bottomSheetCloseButton: {
    padding: widthToDp(1),
  },
  bottomSheetCloseText: {
    fontSize: widthToDp(6),
    fontWeight: "600",
  },
  bottomSheetScrollView: {
    flex: 1,
  },
  bottomSheetScrollContent: {
    paddingHorizontal: widthToDp(5.33),
    paddingBottom: heightToDp(4),
  },
  bottomSheetItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(0),
    borderBottomWidth: 1,
  },
  bottomSheetItemInfo: {
    flex: 1,
    marginRight: widthToDp(2),
  },
  bottomSheetItemName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  bottomSheetItemSku: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  bottomSheetItemQuantity: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  bottomSheetItemPrice: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  actionButtonsContainer: {
    flexDirection: "row",
    gap: widthToDp(2),
  },
  refundButton: {
    flex: 1,
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(4),
    borderRadius: widthToDp(3),
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  refundButtonText: {
    fontSize: widthToDp(3.8),
    fontWeight: "700",
    fontFamily: "Poppins",
    letterSpacing: 0.5,
  },
});
