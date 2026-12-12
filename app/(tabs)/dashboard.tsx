import { formatCurrency } from "@/constants/functions";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { imagePath } from "../../assets/images/imagepath";
import DateRangePicker from "../../components/DateRangePicker";
import { DashboardSkeleton } from "../../components/skeletons";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import supabase from "../../constants/supabase";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { getMerchantRefundAmount } from "../../src/actions/invoicesActions";

interface DashboardMetrics {
  totalProducts: number;
  totalItemsSold: number;
  totalEarnings: number;
  pendingOrders: number;
  completedOrders: number;
}

interface MetricCard {
  title: string;
  value: string;
  icon: string;
  color: string;
  backgroundColor: string;
}

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Use the user profile hook to get user data
  const { user, userProfile, isAuthenticated, isGuest, hasRealSession } =
    useUserProfile();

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

  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalProducts: 0,
    totalItemsSold: 0,
    totalEarnings: 0,
    pendingOrders: 0,
    completedOrders: 0,
  });
  // Only show merchant skeleton after we know this is a merchant session.
  const [loading, setLoading] = useState(false);

  // Date range state - default to last 7 days
  const getDefaultDateRange = () => {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999); // End of today
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);
    startDate.setHours(0, 0, 0, 0); // Start of day 7 days ago
    return { startDate, endDate };
  };

  const [dateRange, setDateRange] = useState(getDefaultDateRange());
  const [showDatePicker, setShowDatePicker] = useState(false);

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

  // Fetch dashboard metrics
  useEffect(() => {
    if (isMerchant) {
      fetchDashboardMetrics();
    }
  }, [isMerchant, user, dateRange]);

  const fetchDashboardMetrics = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Normalize date boundaries (start: 00:00, end: 23:59:59.999) for consistent range filtering
      const startDateNorm = new Date(dateRange.startDate);
      startDateNorm.setHours(0, 0, 0, 0);
      const endDateNorm = new Date(dateRange.endDate);
      endDateNorm.setHours(23, 59, 59, 999);
      const startDateISO = startDateNorm.toISOString();
      const endDateISO = endDateNorm.toISOString();

      // Fetch total products (all-time, not filtered by date range)
      const { count: totalProducts, error: productsError } = await supabase
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      if (productsError) {
        console.error("Error fetching products count:", productsError);
      }

      // Fetch orders data (filtered by date range) for items sold and completed orders
      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select(
          `
          id,
          status,
          total_amount,
          order_items (
            product_id,
            quantity,
            total_price
          )
        `
        )
        .contains("merchant_ids", [user.id])
        .gte("created_at", startDateISO)
        .lte("created_at", endDateISO);

      if (ordersError) {
        console.error("Error fetching orders:", ordersError);
      }

      // Fetch all paid invoices (no date filter); filter client-side for date range
      const { data: invoicesData, error: invoicesError } = await supabase
        .from("invoices")
        .select(
          `
          invoice_amount,
          payment_date,
          created_at,
          order:orders(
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
        .eq("merchant_id", user.id)
        .eq("status", "paid");

      if (invoicesError) {
        console.error("Error fetching invoices:", invoicesError);
      }

      // Client-side filter: keep invoices where payment_date or created_at falls in date range
      const startMs = startDateNorm.getTime();
      const endMs = endDateNorm.getTime();
      const inDateRange = (inv: { payment_date?: string | null; created_at?: string }) => {
        const d = inv.payment_date || inv.created_at;
        if (!d) return false;
        const t = new Date(d).getTime();
        return t >= startMs && t <= endMs;
      };
      const filteredInvoices = (invoicesData || []).filter(inDateRange);

      // Build product-owner map so we only count items whose product belongs to current merchant
      const productIds = new Set<string>();
      ordersData?.forEach((order: any) => {
        (order.order_items || []).forEach((item: any) => {
          if (item.product_id) productIds.add(item.product_id);
        });
      });
      let productOwnerMap = new Map<string, string>();
      if (productIds.size > 0) {
        const { data: productsData, error: productsMapError } = await supabase
          .from("products")
          .select("id, user_id")
          .in("id", Array.from(productIds));
        if (!productsMapError && productsData) {
          productsData.forEach((p: any) => {
            productOwnerMap.set(p.id, p.user_id);
          });
        }
      }

      // Fetch ALL pending orders (not filtered by date range)
      const { data: allPendingOrdersData, error: pendingOrdersError } =
        await supabase
          .from("orders")
          .select("id, status")
          .contains("merchant_ids", [user.id])
          .eq("status", "pending");

      if (pendingOrdersError) {
        console.error("Error fetching pending orders:", pendingOrdersError);
      }

      // Calculate metrics
      let totalItemsSold = 0;
      let totalEarnings = 0;
      let completedOrders = 0;

      // Calculate metrics from date-filtered orders (only count items whose product belongs to current merchant)
      if (ordersData) {
        ordersData.forEach((order) => {
          if (order.status === "completed" && order.order_items) {
            order.order_items.forEach((item: any) => {
              if (productOwnerMap.get(item.product_id) === user.id) {
                totalItemsSold += item.quantity;
              }
            });
            completedOrders++;
          }
        });
      }

      // Earnings: sum invoice amounts; for refund_approved orders, subtract merchant refund amount (only count non-refunded items)
      if (filteredInvoices) {
        filteredInvoices.forEach((invoice: any) => {
          const order = invoice.order as {
            status?: string;
            refund_request?: { refund_request_items?: Array<{ merchant_refund_amount?: number; order_item?: { product?: { user_id?: string } } }> };
          } | null;
          const baseAmount = parseFloat((invoice.invoice_amount || 0).toString());
          const effectiveAmount =
            order?.status === "refund_approved"
              ? baseAmount - getMerchantRefundAmount(order?.refund_request, user.id)
              : baseAmount;
          if (effectiveAmount > 0) {
            totalEarnings += effectiveAmount;
          }
        });
      }

      // Count all pending orders (not filtered by date range)
      const pendingOrders = allPendingOrdersData?.length || 0;

      setMetrics({
        totalProducts: totalProducts || 0,
        totalItemsSold,
        totalEarnings,
        pendingOrders,
        completedOrders,
      });
    } catch (error) {
      console.error("Error fetching dashboard metrics:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDateRangeApply = (startDate: Date, endDate: Date) => {
    // Ensure end date includes the full day
    const adjustedEndDate = new Date(endDate);
    adjustedEndDate.setHours(23, 59, 59, 999);

    // Ensure start date is at the beginning of the day
    const adjustedStartDate = new Date(startDate);
    adjustedStartDate.setHours(0, 0, 0, 0);

    setDateRange({
      startDate: adjustedStartDate,
      endDate: adjustedEndDate,
    });
    setShowDatePicker(false);
  };

  const handleDateRangeCancel = () => {
    setShowDatePicker(false);
  };

  const formatDateRange = (): string => {
    const formatDate = (date: Date): string => {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    };
    return `${formatDate(dateRange.startDate)} - ${formatDate(
      dateRange.endDate
    )}`;
  };

  const handleMetricPress = (title: string) => {
    switch (title) {
      case "Total Products":
        router.push("/(tabs)/myProducts");
        break;
      case "Items Sold":
        router.push({
          pathname: "/mostSoldItems",
          params: {
            startDate: dateRange.startDate.toISOString(),
            endDate: dateRange.endDate.toISOString(),
          },
        });
        break;
      case "Total Earnings":
        router.push({
          pathname: "/earnings",
          params: {
            startDate: dateRange.startDate.toISOString(),
            endDate: dateRange.endDate.toISOString(),
          },
        });
        break;
      case "Pending Orders":
        router.push("/pendingOrders");
        break;
      case "Completed Orders":
        router.replace({
          pathname: "/(tabs)/myMerchantOrder",
          params: { initialStatus: "completed" },
        });
        break;
      case "Invoices":
        router.push("/invoices");
        break;
      default:
        break;
    }
  };

  const metricCards: MetricCard[] = [
    {
      title: "Total Products",
      value: metrics.totalProducts.toString(),
      icon: "📦",
      color: colors.primary,
      backgroundColor: colors.primary + "20",
    },
    {
      title: "Items Sold",
      value: metrics.totalItemsSold.toString(),
      icon: "🛒",
      color: colors.success,
      backgroundColor: colors.success + "20",
    },
    {
      title: "Total Earnings",
      value: formatCurrency(metrics.totalEarnings.toFixed(2)),
      icon: "💰",
      color: colors.warning,
      backgroundColor: colors.warning + "20",
    },
    {
      title: "Pending Orders",
      value: metrics.pendingOrders.toString(),
      icon: "⏳",
      color: colors.warning,
      backgroundColor: colors.warning + "20",
    },
    {
      title: "Completed Orders",
      value: metrics.completedOrders.toString(),
      icon: "✅",
      color: colors.success,
      backgroundColor: colors.success + "20",
    },
    {
      title: "Invoices",
      value: "View",
      icon: "📄",
      color: colors.primary,
      backgroundColor: colors.primary + "20",
    },
  ];

  const renderMetricCard = (card: MetricCard, index: number) => (
    <TouchableOpacity
      key={index}
      activeOpacity={0.7}
      onPress={() => handleMetricPress(card.title)}
      style={[
        styles.metricCard,
        {
          backgroundColor: colors.background,
          borderColor: colors.borderColor,
        },
      ]}
    >
      <View
        style={[styles.metricIcon, { backgroundColor: card.backgroundColor }]}
      >
        <Text style={styles.metricIconText}>{card.icon}</Text>
      </View>
      <View style={styles.metricContent}>
        <Text style={[styles.metricValue, { color: card.color }]}>
          {card.value}
        </Text>
        <Text style={[styles.metricTitle, { color: colors.secondaryText }]}>
          {card.title}
        </Text>
      </View>
    </TouchableOpacity>
  );

  // Never show merchant skeleton for customers/guests or while role is unknown.
  if (!isMerchant) {
    return null;
  }

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <DashboardSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            Dashboard
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: colors.secondaryText }]}
          >
            Welcome back! Here's your business overview
          </Text>
          <TouchableOpacity
            style={styles.dateRangeButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={[styles.dateRangeText, { color: colors.primary }]}>
              📅 {formatDateRange()}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={[styles.refreshButton, { backgroundColor: colors.primary }]}
            onPress={fetchDashboardMetrics}
          >
            <Image
              source={imagePath.refreshIcon}
              style={{
                width: 15,
                height: 15,
                tintColor: colors.buttonText,
                resizeMode: "contain",
              }}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Date Range Picker Modal */}
      <DateRangePicker
        visible={showDatePicker}
        startDate={dateRange.startDate}
        endDate={dateRange.endDate}
        onApply={handleDateRangeApply}
        onCancel={handleDateRangeCancel}
      />

      {/* Metrics Grid */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.metricsGrid}>
          {metricCards.map((card, index) => renderMetricCard(card, index))}
        </View>

        {/* Quick Stats */}
        <View style={styles.quickStatsContainer}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Quick Stats
          </Text>
          <View style={styles.quickStatsGrid}>
            <View
              style={[
                styles.quickStatCard,
                { backgroundColor: colors.primary + "10" },
              ]}
            >
              <Text style={[styles.quickStatValue, { color: colors.primary }]}>
                {metrics.totalProducts > 0
                  ? (
                      (metrics.totalItemsSold / metrics.totalProducts) *
                      100
                    ).toFixed(1)
                  : 0}
                %
              </Text>
              <Text
                style={[styles.quickStatLabel, { color: colors.secondaryText }]}
              >
                Sell-through Rate
              </Text>
            </View>
            <View
              style={[
                styles.quickStatCard,
                { backgroundColor: colors.success + "10" },
              ]}
            >
              <Text style={[styles.quickStatValue, { color: colors.success }]}>
                {metrics.completedOrders > 0
                  ? (metrics.totalEarnings / metrics.completedOrders).toFixed(0)
                  : 0}
              </Text>
              <Text
                style={[styles.quickStatLabel, { color: colors.secondaryText }]}
              >
                Avg Order Value
              </Text>
            </View>
          </View>
        </View>

        <View
          style={{
            marginBottom: heightToDp(30),
          }}
        />
        {/* Recent Activity Placeholder */}
        {/* <View style={styles.recentActivityContainer}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Recent Activity
          </Text>
          <View
            style={[
              styles.placeholderCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.borderColor,
              },
            ]}
          >
            <Image
              source={imagePath.fashionIcon}
              style={styles.placeholderIcon}
              contentFit="contain"
            />
            <Text
              style={[styles.placeholderText, { color: colors.secondaryText }]}
            >
              Recent orders and activities will appear here
            </Text>
          </View>
        </View> */}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // 16px
    paddingBottom: heightToDp(1), // 8px
  },
  headerLeft: {
    flex: 1,
  },
  headerButtons: {
    flexDirection: "row",
    gap: widthToDp(2),
  },
  dateRangeButton: {
    marginTop: heightToDp(1),
    paddingVertical: heightToDp(0.5),
    paddingHorizontal: widthToDp(3),
    borderRadius: widthToDp(2),
    backgroundColor: "transparent",
  },
  dateRangeText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  headerTitle: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 32,
  },
  headerSubtitle: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.25), // 2px
  },
  refreshButton: {
    width: widthToDp(12), // 45px
    height: widthToDp(12), // 45px
    borderRadius: widthToDp(6), // 22.5px
    justifyContent: "center",
    alignItems: "center",
  },
  refreshButtonText: {
    fontSize: widthToDp(4.8), // 18px
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // 32px
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: heightToDp(3), // 24px
  },
  metricCard: {
    width: "48%",
    padding: widthToDp(4), // 15px
    borderRadius: widthToDp(3.2), // 12px
    borderWidth: 1,
    marginBottom: heightToDp(2), // 16px
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  metricIcon: {
    width: widthToDp(12), // 45px
    height: widthToDp(12), // 45px
    borderRadius: widthToDp(6), // 22.5px
    justifyContent: "center",
    alignItems: "center",
    marginBottom: heightToDp(1.5), // 12px
  },
  metricIconText: {
    fontSize: widthToDp(5.33), // 20px
  },
  metricContent: {
    flex: 1,
  },
  metricValue: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 28,
    marginBottom: heightToDp(0.25), // 2px
  },
  metricTitle: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 18,
  },
  quickStatsContainer: {
    marginBottom: heightToDp(3), // 24px
  },
  sectionTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2), // 16px
  },
  quickStatsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  quickStatCard: {
    width: "48%",
    padding: widthToDp(4), // 15px
    borderRadius: widthToDp(3.2), // 12px
    alignItems: "center",
  },
  quickStatValue: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5), // 4px
  },
  quickStatLabel: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  recentActivityContainer: {
    marginBottom: heightToDp(2), // 16px
  },
  placeholderCard: {
    padding: widthToDp(8), // 30px
    borderRadius: widthToDp(3.2), // 12px
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderIcon: {
    width: widthToDp(16), // 60px
    height: widthToDp(16), // 60px
    marginBottom: heightToDp(2), // 16px
    opacity: 0.5,
  },
  placeholderText: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
