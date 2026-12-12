import { OrderCardSkeleton } from "@/components/skeletons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { imagePath } from "../../assets/images/imagepath";
import CustomButton from "../../components/ui/CustomButton";
import { Colors } from "../../constants/Colors";
import { formatCurrency } from "../../constants/functions";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import supabase from "../../constants/supabase";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import {
  displayNameForCustomer,
  displayPhoneForCustomer,
} from "../../src/utils/customerAccountDeletion";

// OrderItem interface for merchant view - only includes merchant prices
// For customers, admin_price and total_price_admin would be used instead
interface OrderItem {
  id: string;
  product_id: string;
  product_name: string;
  product_price: number; // Merchant price (what merchant receives)
  quantity: number;
  total_price: number; // Total at merchant price (product_price * quantity)
  selected_size?: string;
  selected_color?: string;
  selected_variant?: any;
  sku?: string;
  created_at: string;
}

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
    order_item?: OrderItem;
  }[];
}

interface Order {
  id: string;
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
  customer_name?: string;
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
  final_amount?: number; // total_amount - refunded_amount
  created_at: string;
  updated_at: string;
}

export default function MyOrdersScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Use the user profile hook to get user data
  const { user, userProfile, isAuthenticated, isGuest, hasRealSession } =
    useUserProfile();
  const { initialStatus } = useLocalSearchParams<{
    initialStatus?: string;
  }>();

  const isMerchant = useMemo(
    () =>
      Boolean(
        hasRealSession &&
          !isGuest &&
          user?.id &&
          user.id !== "guest" &&
          userProfile?.user_type === "merchant",
      ),
    [hasRealSession, isGuest, user?.id, userProfile?.user_type],
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false); // initial / refresh loading
  const [loadingMore, setLoadingMore] = useState(false); // pagination loading
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 10;
  const [hasMore, setHasMore] = useState(true);
  const [selectedTab, setSelectedTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  const statusTabs: { label: string; value: string }[] = [
    { label: "All", value: "all" },
    { label: "Assigning Delivery", value: "assigning_delivery" },
    { label: "Pending", value: "pending" },
    { label: "Ongoing", value: "ongoing" },
    { label: "Packing", value: "packing" },
    { label: "Picked", value: "picked" },
    { label: "In Transit", value: "in_transit" },
    { label: "Completed", value: "completed" },
    { label: "Cancelled", value: "cancelled" },
  ];

  // Redirect before paint so customers/guests never see merchant chrome.
  useLayoutEffect(() => {
    if (!isAuthenticated || isGuest || user?.id === "guest") {
      if (isGuest || user?.id === "guest") {
        router.replace("/(tabs)");
        return;
      }
      if (!isAuthenticated) {
        router.replace("/onboarding/login");
      }
      return;
    }
    if (userProfile && userProfile.user_type !== "merchant") {
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, isGuest, user?.id, userProfile]);

  // Fetch orders when user is available
  useEffect(() => {
    if (isMerchant) {
      fetchOrders(0, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMerchant, user]);

  // Apply initial status if provided via navigation params
  useEffect(() => {
    if (typeof initialStatus === "string" && initialStatus.length > 0) {
      const index = statusTabs.findIndex((t) => t.value === initialStatus);
      if (index >= 0) {
        setSelectedTab(index);
      }
    }
    // Only run on mount and when param changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStatus]);

  const fetchOrders = async (
    nextPage: number = page,
    replace: boolean = false
  ) => {
    if (!user) return;

    // Prevent multiple simultaneous fetches
    if (loading || loadingMore) return;

    // Use separate flags for first page vs pagination
    if (replace || nextPage === 0) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    try {
      const from = nextPage * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      // Fetch orders where the user is one of the merchants (paginated)
      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select(
          `
          *,
          order_items(*)
        `
        )
        .contains("merchant_ids", [user.id])
        .order("created_at", { ascending: false })
        .range(from, to);

      if (ordersError) {
        console.error("Error fetching orders:", ordersError);
        return;
      }

      // Fetch addresses for the current page of orders
      const addressIds =
        ordersData
          ?.map((order) => order.delivery_address_id)
          .filter((id) => id) || [];

      let addresses: any[] = [];
      if (addressIds.length > 0) {
        const { data: addressesData, error: addressesError } = await supabase
          .from("user_addresses")
          .select("*")
          .in("id", addressIds);

        if (addressesError) {
          console.warn("Error fetching addresses:", addressesError);
        } else {
          addresses = addressesData || [];
        }
      }

      // Filter order items to only show items belonging to current merchant
      // Extract all product_ids from order_items
      const allProductIds = new Set<string>();
      ordersData?.forEach((order) => {
        order.order_items?.forEach((item: any) => {
          if (item.product_id) {
            allProductIds.add(item.product_id);
          }
        });
      });

      // Fetch products to get their user_id (merchant owner)
      let productOwnerMap = new Map<string, string>();
      if (allProductIds.size > 0) {
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select("id, user_id")
          .in("id", Array.from(allProductIds));

        if (!productsError && productsData) {
          productsData.forEach((product: any) => {
            productOwnerMap.set(product.id, product.user_id);
          });
        }
      }

      // Filter order items to only include items where product belongs to current merchant
      const ordersWithFilteredItems =
        ordersData?.map((order) => {
          const filteredItems = (order.order_items || []).filter(
            (item: any) => {
              const productOwnerId = productOwnerMap.get(item.product_id);
              return productOwnerId === user.id;
            }
          );
          return {
            ...order,
            order_items: filteredItems,
          };
        }) || [];

      // Fetch refund requests for these orders (only approved refunds)
      const orderIds = ordersWithFilteredItems.map((o) => o.id);
      let refundRequestsMap = new Map<string, any>();

      if (orderIds.length > 0) {
        const { data: refundsData, error: refundsError } = await supabase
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

      // Combine orders with their addresses and refund information
      // Note: For merchants, we calculate totals based on order items only (no delivery fees)
      const ordersWithAddresses = ordersWithFilteredItems.map((order) => {
        const refundRequest = refundRequestsMap.get(order.id);
        const refundedAmount = refundRequest?.refund_amount || 0;
        // Calculate merchant total from items only (sum of total_price)
        const merchantItemsTotal = order.order_items.reduce(
          (sum: number, item: OrderItem) => sum + item.total_price,
          0
        );
        const finalAmount = merchantItemsTotal - refundedAmount;

        return {
          ...order,
          delivery_address:
            addresses.find((addr) => addr.id === order.delivery_address_id) ||
            null,
          refund_request: refundRequest || undefined,
          refunded_amount: refundedAmount,
          final_amount: finalAmount,
        };
      });

      const merged = replace
        ? ordersWithAddresses
        : [
            ...orders,
            ...ordersWithAddresses.filter(
              (o) => !orders.some((existing) => existing.id === o.id)
            ),
          ];

      setOrders(merged);
      setPage(nextPage);
      setHasMore((ordersData?.length || 0) === PAGE_SIZE);
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setHasMore(true);
    setPage(0);
    await fetchOrders(0, true);
    setRefreshing(false);
  };

  const handleLoadMore = async () => {
    if (!hasMore || loading || loadingMore) return;
    const next = page + 1;
    await fetchOrders(next, false);
  };

  const handleViewOrder = (order: Order) => {
    router.push({
      pathname: "/orderDetail",
      params: { orderId: order.id },
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "assigning_delivery":
        return colors.warning;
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

  const sortedOrders = React.useMemo(() => {
    return [...orders].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    const currentValue = statusTabs[selectedTab].value;
    let filtered =
      currentValue === "all"
        ? sortedOrders
        : sortedOrders.filter((order) => order.status === currentValue);

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((order) => {
        // Search by order_id (merchant-prefixed order ID)
        if (order.order_id?.toLowerCase().includes(query)) return true;

        // Search by order number (fallback)
        if (order.order_number.toLowerCase().includes(query)) return true;

        // Search by order ID (UUID)
        if (order.id.toLowerCase().includes(query)) return true;

        // Search by customer name (skip scrubbed deleted-customer snapshots)
        const custName = (order.customer_name || "").toLowerCase();
        const addrName = (order.delivery_address?.name || "").toLowerCase();
        if (
          custName &&
          custName !== "deleted customer" &&
          custName.includes(query)
        )
          return true;
        if (
          addrName &&
          addrName !== "deleted" &&
          addrName !== "deleted customer" &&
          addrName.includes(query)
        )
          return true;

        // Search by phone number (hidden for deleted customers)
        if (order.delivery_address?.phone?.includes(query)) return true;

        // Search by product names
        if (
          order.order_items.some((item) =>
            item.product_name.toLowerCase().includes(query)
          )
        )
          return true;

        return false;
      });
    }

    return filtered;
  }, [sortedOrders, selectedTab, searchQuery]);

  // Helper function to calculate merchant total from order items only
  // Merchants should only see the sum of their product prices (no delivery fees, discounts, etc.)
  const calculateMerchantTotal = (order: Order): number => {
    return order.order_items.reduce(
      (sum, orderItem) => sum + orderItem.total_price,
      0
    );
  };

  const renderOrderItem = ({ item }: { item: Order }) => {
    const firstProduct = item.order_items[0];
    const totalItems = item.order_items.reduce(
      (sum, orderItem) => sum + orderItem.quantity,
      0
    );

    // Calculate merchant total (sum of item prices only, no delivery charges)
    const merchantTotal = calculateMerchantTotal(item);

    // Get refunded item IDs for marking
    const refundedItemIds = new Set(
      item.refund_request?.refund_request_items?.map(
        (ri) => ri.order_item_id
      ) || []
    );

    // Get refunded items with quantities
    const refundedItemsMap = new Map<string, number>();
    item.refund_request?.refund_request_items?.forEach((ri) => {
      refundedItemsMap.set(ri.order_item_id, ri.quantity);
    });

    const hasRefund =
      item.refund_request && item.refunded_amount && item.refunded_amount > 0;

    // Calculate final merchant amount after refund
    const finalMerchantAmount = merchantTotal - (item.refunded_amount || 0);

    return (
      <TouchableOpacity
        style={[styles.orderCard, { backgroundColor: colors.background }]}
        onPress={() => handleViewOrder(item)}
        activeOpacity={0.7}
      >
        <View style={styles.orderHeader}>
          <Text
            numberOfLines={1}
            style={[styles.orderNumber, { color: colors.darkText }]}
          >
            #{item.order_id || item.order_number}
          </Text>
          <Text
            style={[styles.orderStatus, { color: getStatusColor(item.status) }]}
          >
            {formatStatus(item.status)}
          </Text>
        </View>

        <View style={styles.orderDetails}>
          <Text style={[styles.orderDate, { color: colors.secondaryText }]}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        {(item.customer_name || item.delivery_address) && (
          <View style={styles.customerDetails}>
            <Text
              numberOfLines={1}
              style={[styles.customerName, { color: colors.darkText }]}
            >
              {displayNameForCustomer({
                snapshotName:
                  item.customer_name || item.delivery_address?.name,
              })}
            </Text>
            {displayPhoneForCustomer({
              snapshotName:
                item.customer_name || item.delivery_address?.name,
              phone:
                item.delivery_address?.phone ||
                (item as any).delivery_address_phone,
            }) ? (
              <Text
                numberOfLines={1}
                style={[styles.customerPhone, { color: colors.secondaryText }]}
              >
                {displayPhoneForCustomer({
                  snapshotName:
                    item.customer_name || item.delivery_address?.name,
                  phone:
                    item.delivery_address?.phone ||
                    (item as any).delivery_address_phone,
                })}
              </Text>
            ) : null}
          </View>
        )}

        <View style={styles.orderItems}>
          <Text style={[styles.itemsLabel, { color: colors.secondaryText }]}>
            {totalItems} item{totalItems !== 1 ? "s" : ""}
          </Text>
          {item.order_items.slice(0, 2).map((orderItem) => {
            const isRefunded = refundedItemIds.has(orderItem.id);
            const refundedQty = refundedItemsMap.get(orderItem.id) || 0;
            const isPartiallyRefunded =
              refundedQty > 0 && refundedQty < orderItem.quantity;

            return (
              <View key={orderItem.id} style={styles.orderItem}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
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
                      {orderItem.product_name}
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
                  {orderItem.sku && (
                    <Text
                      style={[styles.itemSku, { color: colors.secondaryText }]}
                    >
                      SKU: {orderItem.sku}
                    </Text>
                  )}
                </View>
                <View style={{ alignItems: "flex-end" }}>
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
                    Qty: {orderItem.quantity}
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
              </View>
            );
          })}
          {item.order_items.length > 2 && (
            <Text style={[styles.moreItems, { color: colors.secondaryText }]}>
              +{item.order_items.length - 2} more items
            </Text>
          )}
        </View>

        {/* Show refund information if applicable */}
        {hasRefund && (
          <View
            style={[
              styles.refundInfo,
              { backgroundColor: colors.lightGray + "40" },
            ]}
          >
            <View style={styles.refundRow}>
              <Text
                style={[styles.refundLabel, { color: colors.secondaryText }]}
              >
                Items Total:
              </Text>
              <Text style={[styles.refundValue, { color: colors.darkText }]}>
                {formatCurrency(merchantTotal)}
              </Text>
            </View>
            <View style={styles.refundRow}>
              <Text style={[styles.refundLabel, { color: colors.danger }]}>
                Refunded:
              </Text>
              <Text style={[styles.refundValue, { color: colors.danger }]}>
                -{formatCurrency(item.refunded_amount || 0)}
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
                style={[styles.finalAmountLabel, { color: colors.darkText }]}
              >
                Final Amount:
              </Text>
              <Text
                style={[styles.finalAmountValue, { color: colors.primary }]}
              >
                {formatCurrency(finalMerchantAmount)}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.orderFooter}>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.paymentMethod, { color: colors.secondaryText }]}
            >
              {item.payment_method === "cash_on_delivery"
                ? "Cash on Delivery"
                : "Card Payment"}
            </Text>
            {!hasRefund && (
              <Text style={[styles.orderTotal, { color: colors.darkText }]}>
                Total: {formatCurrency(merchantTotal)}
              </Text>
            )}
          </View>
          <CustomButton
            title="View Details"
            variant="outline"
            onPress={() => handleViewOrder(item)}
            containerStyle={styles.viewButton}
            textStyle={{ color: colors.primary }}
          />
        </View>
      </TouchableOpacity>
    );
  };

  // Never show merchant orders UI for customers/guests.
  if (!isMerchant) {
    return null;
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          My Orders
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.background,
              borderColor: colors.lightGray,
              color: colors.darkText,
            },
          ]}
          placeholder="Search by order ID, phone, customer name..."
          placeholderTextColor={colors.secondaryText}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {/* Segmented Control */}
      <View
        style={[
          styles.segmentedControl,
          { backgroundColor: colors.primaryLight },
        ]}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row" }}>
            {statusTabs.map((tab, index) => (
              <Pressable
                key={tab.value}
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
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Orders List — merchant skeleton only for confirmed merchants */}
      {isMerchant && loading && orders.length === 0 ? (
        <View style={styles.skeletonContainer}>
          {[1, 2, 3].map((i) => (
            <OrderCardSkeleton key={i} />
          ))}
        </View>
      ) : filteredOrders.length > 0 || refreshing ? (
        <FlatList
          data={filteredOrders}
          renderItem={renderOrderItem}
          contentInset={{ bottom: heightToDp(10) }}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.ordersList}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.2}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoading}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text
                  style={[styles.loadingText, { color: colors.secondaryText }]}
                >
                  Loading more...
                </Text>
              </View>
            ) : !hasMore ? (
              <View style={styles.footerDone}>
                <Text
                  style={[styles.footerText, { color: colors.secondaryText }]}
                >
                  No more orders
                </Text>
              </View>
            ) : null
          }
        />
      ) : (
        <View style={styles.emptyState}>
          <Image
            source={imagePath.fashionIcon}
            style={styles.emptyStateIcon}
            contentFit="contain"
          />
          <Text style={[styles.emptyStateTitle, { color: colors.darkText }]}>
            No {statusTabs[selectedTab].label} Orders
          </Text>
          <Text
            style={[styles.emptyStateText, { color: colors.secondaryText }]}
          >
            Orders for your products will appear here
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // ~16px
    paddingBottom: heightToDp(1), // ~8px
  },
  headerTitle: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 30,
  },
  searchContainer: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(1), // 8px
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: widthToDp(2), // 8px
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(1.5), // 12px
    fontSize: widthToDp(3.73), // 14px
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  segmentedControl: {
    flexDirection: "row",
    marginHorizontal: widthToDp(5.33),
    marginTop: heightToDp(1),
    borderRadius: widthToDp(2),
    padding: widthToDp(3),
  },
  tabButton: {
    paddingVertical: heightToDp(1),
    paddingHorizontal: widthToDp(3),
    alignItems: "center",
    borderRadius: widthToDp(1.8),
    marginRight: widthToDp(2),
  },
  selectedTab: {
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  tabText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  selectedTabText: {
    fontWeight: "600",
  },
  addButton: {
    // width: widthToDp(32), // 120px
  },
  productsList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // ~32px
  },
  productCard: {
    borderRadius: 12,
    padding: widthToDp(4), // 15px
    marginBottom: heightToDp(2), // 16px
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productHeader: {
    flexDirection: "row",
    marginBottom: heightToDp(1.5), // 12px
  },
  productImage: {
    width: widthToDp(16), // 60px
    height: widthToDp(16), // 60px
    borderRadius: 8,
    marginRight: widthToDp(3), // 12px
  },
  productInfo: {
    flex: 1,
    justifyContent: "center",
  },
  productName: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 22,
    marginBottom: heightToDp(0.25), // 2px
  },
  productCategory: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 18,
    marginBottom: heightToDp(0.25), // 2px
  },
  productPrice: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 21,
  },
  productStatus: {
    justifyContent: "center",
  },
  statusText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 18,
    textTransform: "capitalize",
  },
  productDetails: {
    marginBottom: heightToDp(1.5), // 12px
  },
  productDescription: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 19,
    marginBottom: heightToDp(0.5), // 4px
  },
  productQuantity: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 19,
  },
  productActions: {
    flexDirection: "row",
    gap: widthToDp(2), // 8px
  },
  actionButton: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  emptyStateIcon: {
    width: widthToDp(20), // 75px
    height: widthToDp(20), // 75px
    marginBottom: heightToDp(2), // 16px
    opacity: 0.5,
  },
  emptyStateTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 27,
    textAlign: "center",
    marginBottom: heightToDp(0.5), // 4px
  },
  emptyStateText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 22,
    textAlign: "center",
    marginBottom: heightToDp(3), // 24px
  },
  emptyStateButton: {
    width: widthToDp(64), // 240px
  },
  loadingState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  skeletonContainer: {
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(2),
  },
  loadingText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 22,
  },
  footerLoading: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
  },
  footerDone: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
  },
  footerText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  // New styles for subcategories
  subcategoriesContainer: {
    marginTop: heightToDp(0.5), // 4px
  },
  subcategoriesLabel: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 18,
    marginBottom: heightToDp(0.5), // 4px
  },
  subcategoriesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(1), // 4px
  },
  subcategoryChip: {
    paddingHorizontal: widthToDp(2), // 8px
    paddingVertical: heightToDp(0.5), // 4px
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  subcategoryText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    //    lineHeight: 18,
  },
  orderCard: {
    borderRadius: 12,
    padding: widthToDp(4), // 15px
    marginBottom: heightToDp(2), // 16px
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1), // 8px
  },
  orderNumber: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
    lineHeight: 22,
    width: widthToDp(40),
  },
  orderStatus: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    lineHeight: 18,
    textTransform: "capitalize",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1), // 8px
  },
  orderDate: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
  },
  orderTotal: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    lineHeight: 21,
  },
  customerDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1), // 8px
  },
  customerName: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "600",
    fontFamily: "Poppins",
    lineHeight: 19,
    flex: 1,
    marginRight: widthToDp(2),
  },
  customerPhone: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
  },
  orderItems: {
    marginBottom: heightToDp(1), // 8px
  },
  itemsLabel: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
    marginBottom: heightToDp(0.5), // 4px
  },
  orderItem: {
    marginBottom: heightToDp(0.5), // 4px
  },
  itemName: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    lineHeight: 19,
  },
  itemQuantity: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
  },
  itemSku: {
    fontSize: widthToDp(3),
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  moreItems: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: heightToDp(1), // 8px
  },
  paymentMethod: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    lineHeight: 18,
  },
  viewButton: {
    // width: widthToDp(32), // 120px
  },
  ordersList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // ~32px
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
    marginTop: heightToDp(0.2),
  },
  refundInfo: {
    marginTop: heightToDp(1),
    marginBottom: heightToDp(1),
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
});
