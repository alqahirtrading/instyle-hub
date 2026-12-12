import { formatCurrency } from "@/constants/functions";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateRangePicker from "../components/DateRangePicker";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import {
  fetchInvoiceSummary,
  fetchMerchantInvoices,
  getMerchantRefundAmount,
} from "../src/actions/invoicesActions";
import { useAppDispatch } from "../src/store/hooks";
import { Invoice } from "../src/types/orders";

interface InvoiceSummary {
  totalPaid: number;
  totalPending: number;
  totalOverdue: number;
  upcomingCount: number;
  overdueCount: number;
  paidCount: number;
  pendingCount: number;
}

export default function InvoicesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { user, userProfile, isAuthenticated } = useUserProfile();
  const dispatch = useAppDispatch();

  const [paidInvoices, setPaidInvoices] = useState<Invoice[]>([]);
  const [pendingInvoices, setPendingInvoices] = useState<Invoice[]>([]);
  const [refundedInvoices, setRefundedInvoices] = useState<Invoice[]>([]);
  const [summary, setSummary] = useState<InvoiceSummary>({
    totalPaid: 0,
    totalPending: 0,
    totalOverdue: 0,
    upcomingCount: 0,
    overdueCount: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<
    "paid" | "upcoming" | "refunded"
  >("paid");
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (user && userProfile?.user_type === "merchant") {
      fetchData();
    }
  }, [user, userProfile, startDate, endDate]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Prepare date filters
      const dateFilters: { startDate?: string; endDate?: string } = {};
      if (startDate) {
        dateFilters.startDate = startDate.toISOString().split("T")[0];
      }
      if (endDate) {
        dateFilters.endDate = endDate.toISOString().split("T")[0];
      }

      // Fetch summary with date filters
      const summaryResult = await dispatch(
        fetchInvoiceSummary(dateFilters)
      ).unwrap();
      setSummary(summaryResult);

      // Fetch all invoices with date filters
      const allInvoicesResult = await dispatch(
        fetchMerchantInvoices({
          status: "all",
          limit: 200,
          ...dateFilters,
        })
      ).unwrap();

      // Filter invoices based on invoice status and order refund status
      // Hide invoices with 0 amount. Only show in Refunded tab when THIS merchant's items were refunded.
      const paid = (allInvoicesResult || []).filter((invoice) => {
        const order = invoice.order as any;
        const merchantRefundAmount = getMerchantRefundAmount(
          order?.refund_request,
          user.id
        );
        const hasAmount = (invoice.invoice_amount ?? 0) > 0;
        const isMerchantRefunded =
          order?.status === "refund_approved" && merchantRefundAmount > 0;
        return invoice.status === "paid" && !isMerchantRefunded && hasAmount;
      });

      const refunded = (allInvoicesResult || []).filter((invoice) => {
        const order = invoice.order as any;
        const merchantRefundAmount = getMerchantRefundAmount(
          order?.refund_request,
          user.id
        );
        return (
          order?.status === "refund_approved" && merchantRefundAmount > 0
        );
      });

      const unpaid = (allInvoicesResult || []).filter((invoice) => {
        const order = invoice.order as any;
        const merchantRefundAmount = getMerchantRefundAmount(
          order?.refund_request,
          user.id
        );
        const hasAmount = (invoice.invoice_amount ?? 0) > 0;
        const isMerchantRefunded =
          order?.status === "refund_approved" && merchantRefundAmount > 0;
        return invoice.status !== "paid" && !isMerchantRefunded && hasAmount;
      });

      setPaidInvoices(paid);
      setRefundedInvoices(refunded);
      setPendingInvoices(unpaid);
    } catch (error) {
      console.error("Error fetching invoices:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleViewInvoice = (invoice: Invoice) => {
    router.push({
      pathname: "/invoiceDetail",
      params: { invoiceId: invoice.id },
    });
  };

  const getDaysSinceCreation = (createdAt: string): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const created = new Date(createdAt);
    created.setHours(0, 0, 0, 0);
    const diffTime = today.getTime() - created.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const formatInvoiceStatusLabel = (status: Invoice["status"]): string => {
    if (status === "paid") return "Paid";
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  /** Calendar days past due_date (0 if due today or in the future). */
  const getDaysPastDue = (invoice: Invoice): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(invoice.due_date);
    due.setHours(0, 0, 0, 0);
    return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  };

  /** Calendar days until due_date (0 if due today; negative if past due). */
  const getDaysUntilDue = (invoice: Invoice): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(invoice.due_date);
    due.setHours(0, 0, 0, 0);
    return Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const isInvoiceOverdueVisual = (invoice: Invoice): boolean => {
    if (invoice.status === "overdue") return true;
    const daysPastDue = getDaysPastDue(invoice);
    if (invoice.status === "pending" && daysPastDue > 0) return true;
    const daysSinceCreation = getDaysSinceCreation(invoice.created_at);
    return invoice.status === "pending" && daysSinceCreation >= 15;
  };

  const renderRefundedInvoice = ({ item }: { item: Invoice }) => {
    const order = item.order as any;
    const refundRequest = order?.refund_request as any;
    // Show this merchant's refund amount (only their items were refunded)
    const refundedAmount =
      (user && getMerchantRefundAmount(refundRequest, user.id)) ||
      item.invoice_amount;

    return (
      <TouchableOpacity
        style={[styles.invoiceCard, { backgroundColor: colors.background }]}
        onPress={() => handleViewInvoice(item)}
        activeOpacity={0.7}
      >
        <View style={styles.invoiceHeader}>
          <View>
            <Text
              style={[styles.invoiceNumber, { color: colors.darkText }]}
              numberOfLines={1}
            >
              {item.invoice_number}
            </Text>
            {order?.order_id || order?.order_number ? (
              <Text
                style={[styles.orderNumber, { color: colors.secondaryText }]}
              >
                Order: #{order?.order_id || order?.order_number}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: colors.danger + "20",
              },
            ]}
          >
            <Text style={[styles.statusText, { color: colors.danger }]}>
              Refunded
            </Text>
          </View>
        </View>

        <View style={styles.invoiceDetails}>
          <Text style={[styles.amount, { color: colors.darkText }]}>
            {formatCurrency(refundedAmount.toFixed(2))}
          </Text>
          <Text style={[styles.date, { color: colors.secondaryText }]}>
            Created: {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderPaidInvoice = ({ item }: { item: Invoice }) => {
    const order = item.order as any;
    const isPaid = item.status === "paid";
    const statusLabel = formatInvoiceStatusLabel(item.status);

    return (
      <TouchableOpacity
        style={[styles.invoiceCard, { backgroundColor: colors.background }]}
        onPress={() => handleViewInvoice(item)}
        activeOpacity={0.7}
      >
        <View style={styles.invoiceHeader}>
          <View>
            <Text
              style={[styles.invoiceNumber, { color: colors.darkText }]}
              numberOfLines={1}
            >
              {item.invoice_number}
            </Text>
            {order?.order_id || order?.order_number ? (
              <Text
                style={[styles.orderNumber, { color: colors.secondaryText }]}
              >
                Order: #{order?.order_id || order?.order_number}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: isPaid
                  ? colors.success + "20"
                  : colors.danger + "20",
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: isPaid ? colors.success : colors.danger },
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.invoiceDetails}>
          <Text style={[styles.amount, { color: colors.darkText }]}>
            {formatCurrency(item.invoice_amount.toFixed(2))}
          </Text>
          {isPaid && item.payment_date && (
            <Text style={[styles.date, { color: colors.secondaryText }]}>
              Paid: {new Date(item.payment_date).toLocaleDateString()}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderPendingInvoice = ({ item }: { item: Invoice }) => {
    const order = item.order as any;
    const isPaid = item.status === "paid";
    const daysSinceCreation = getDaysSinceCreation(item.created_at);
    const daysPastDue = getDaysPastDue(item);
    const daysUntilDue = getDaysUntilDue(item);
    const isOverdue = isInvoiceOverdueVisual(item);
    const statusLabel = formatInvoiceStatusLabel(item.status);

    return (
      <TouchableOpacity
        style={[
          styles.invoiceCard,
          {
            backgroundColor: colors.background,
            borderLeftWidth: 4,
            borderLeftColor: isPaid
              ? colors.success
              : isOverdue
              ? colors.warning
              : colors.primary,
          },
        ]}
        onPress={() => handleViewInvoice(item)}
        activeOpacity={0.7}
      >
        <View style={styles.invoiceHeader}>
          <View>
            <Text
              style={[styles.invoiceNumber, { color: colors.darkText }]}
              numberOfLines={1}
            >
              {item.invoice_number}
            </Text>
            {order?.order_id || order?.order_number ? (
              <Text
                style={[styles.orderNumber, { color: colors.secondaryText }]}
              >
                Order: #{order?.order_id || order?.order_number}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: isPaid
                  ? colors.success + "20"
                  : isOverdue
                  ? colors.warning + "20"
                  : colors.primary + "20",
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color: isPaid
                    ? colors.success
                    : isOverdue
                    ? colors.warning
                    : colors.primary,
                },
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.invoiceDetails}>
          <Text style={[styles.amount, { color: colors.darkText }]}>
            {formatCurrency(item.invoice_amount.toFixed(2))}
          </Text>
          {isPaid && item.payment_date ? (
            <Text style={[styles.date, { color: colors.secondaryText }]}>
              Paid: {new Date(item.payment_date).toLocaleDateString()}
            </Text>
          ) : (
            <View style={styles.dueDateContainer}>
              <Text style={[styles.date, { color: colors.secondaryText }]}>
                Due: {new Date(item.due_date).toLocaleDateString()}
              </Text>
              {isOverdue ? (
                <Text style={[styles.overdueText, { color: colors.warning }]}>
                  {(() => {
                    const n =
                      daysPastDue > 0
                        ? daysPastDue
                        : item.status === "overdue"
                          ? Math.max(1, daysSinceCreation)
                          : daysSinceCreation;
                    return `${n} day${n !== 1 ? "s" : ""} overdue`;
                  })()}
                </Text>
              ) : daysUntilDue > 0 ? (
                <Text style={[styles.daysText, { color: colors.primary }]}>
                  {daysUntilDue} day{daysUntilDue !== 1 ? "s" : ""} until due
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
            Loading invoices...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentInvoices =
    selectedTab === "paid"
      ? paidInvoices
      : selectedTab === "refunded"
      ? refundedInvoices
      : pendingInvoices;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { borderColor: colors.borderColor }]}
        >
          <Text style={{ color: colors.primary }}>Back</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Invoices
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: widthToDp(2),
          }}
        >
          {(startDate || endDate) && (
            <TouchableOpacity
              onPress={() => {
                setStartDate(null);
                setEndDate(null);
              }}
              style={[
                styles.filterBtn,
                {
                  borderColor: colors.danger,
                  backgroundColor: colors.danger + "20",
                },
              ]}
            >
              <Text style={{ color: colors.danger, fontSize: widthToDp(3.2) }}>
                Clear
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={[
              styles.filterBtn,
              {
                borderColor: colors.borderColor,
                backgroundColor:
                  startDate || endDate ? colors.primary + "20" : "transparent",
              },
            ]}
          >
            <Text style={{ color: colors.primary, fontSize: widthToDp(3.2) }}>
              {startDate || endDate ? "Filtered" : "Filter"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={true}
        style={styles.summaryScroll}
        contentContainerStyle={styles.summaryContainer}
        bounces={false}
        alwaysBounceHorizontal={false}
      >
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.success + "15",
              borderLeftWidth: 4,
              borderLeftColor: colors.success,
            },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
            Total Paid
          </Text>
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {formatCurrency(summary.totalPaid.toFixed(2))}
          </Text>
          <Text style={[styles.summaryCount, { color: colors.secondaryText }]}>
            {summary.paidCount} invoice{summary.paidCount !== 1 ? "s" : ""}
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.warning + "15",
              borderLeftWidth: 4,
              borderLeftColor: colors.warning,
            },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
            Pending
          </Text>
          <Text style={[styles.summaryValue, { color: colors.warning }]}>
            {formatCurrency(summary.totalPending.toFixed(2))}
          </Text>
          <Text style={[styles.summaryCount, { color: colors.secondaryText }]}>
            {summary.pendingCount} invoice
            {summary.pendingCount !== 1 ? "s" : ""}
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.primary + "15",
              borderLeftWidth: 4,
              borderLeftColor: colors.primary,
              marginRight: widthToDp(2.67), // Keep consistent margin
            },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
            Upcoming
          </Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>
            {summary.upcomingCount}
          </Text>
          <Text style={[styles.summaryCount, { color: colors.secondaryText }]}>
            invoice{summary.upcomingCount !== 1 ? "s" : ""} due soon
          </Text>
        </View>
      </ScrollView>

      {/* Tabs */}
      <View
        style={[styles.tabContainer, { backgroundColor: colors.primaryLight }]}
      >
        <Pressable
          style={[
            styles.tab,
            selectedTab === "paid" && [
              styles.activeTab,
              { backgroundColor: colors.background },
            ],
          ]}
          onPress={() => setSelectedTab("paid")}
        >
          <Text
            style={[
              styles.tabText,
              { color: colors.darkText },
              selectedTab === "paid" && [
                styles.activeTabText,
                { color: colors.primary },
              ],
            ]}
          >
            Paid ({paidInvoices.length})
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.tab,
            selectedTab === "upcoming" && [
              styles.activeTab,
              { backgroundColor: colors.background },
            ],
          ]}
          onPress={() => setSelectedTab("upcoming")}
        >
          <Text
            style={[
              styles.tabText,
              { color: colors.darkText },
              selectedTab === "upcoming" && [
                styles.activeTabText,
                { color: colors.primary },
              ],
            ]}
          >
            Upcoming ({pendingInvoices.length})
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.tab,
            selectedTab === "refunded" && [
              styles.activeTab,
              { backgroundColor: colors.background },
            ],
          ]}
          onPress={() => setSelectedTab("refunded")}
        >
          <Text
            style={[
              styles.tabText,
              { color: colors.darkText },
              selectedTab === "refunded" && [
                styles.activeTabText,
                { color: colors.primary },
              ],
            ]}
          >
            Refunded ({refundedInvoices.length})
          </Text>
        </Pressable>
      </View>

      {/* Invoice List */}
      {currentInvoices.length > 0 ? (
        <FlatList
          data={currentInvoices}
          keyExtractor={(item) => item.id}
          renderItem={
            selectedTab === "paid"
              ? renderPaidInvoice
              : selectedTab === "refunded"
              ? renderRefundedInvoice
              : renderPendingInvoice
          }
          contentContainerStyle={styles.listContent}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={[styles.emptyTitle, { color: colors.darkText }]}>
                No{" "}
                {selectedTab === "paid"
                  ? "paid"
                  : selectedTab === "refunded"
                  ? "refunded"
                  : "pending"}{" "}
                invoices
              </Text>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                {selectedTab === "paid"
                  ? "Paid invoices will appear here"
                  : selectedTab === "refunded"
                  ? "Refunded invoices will appear here"
                  : "Pending invoices will appear here"}
              </Text>
            </View>
          }
        />
      ) : (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.darkText }]}>
            No{" "}
            {selectedTab === "paid"
              ? "paid"
              : selectedTab === "refunded"
              ? "refunded"
              : "pending"}{" "}
            invoices
          </Text>
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            {selectedTab === "paid"
              ? "Paid invoices will appear here"
              : selectedTab === "refunded"
              ? "Refunded invoices will appear here"
              : "Pending invoices will appear here"}
          </Text>
        </View>
      )}

      {/* Date Range Picker */}
      <DateRangePicker
        visible={showDatePicker}
        startDate={
          startDate || new Date(new Date().setMonth(new Date().getMonth() - 1))
        }
        endDate={endDate || new Date()}
        onApply={(start, end) => {
          setStartDate(start);
          setEndDate(end);
          setShowDatePicker(false);
        }}
        onCancel={() => {
          setShowDatePicker(false);
        }}
      />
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
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(2),
    paddingBottom: heightToDp(1),
  },
  backBtn: {
    paddingVertical: heightToDp(0.75),
    paddingHorizontal: widthToDp(2.5),
    borderWidth: 1,
    borderRadius: 8,
  },
  filterBtn: {
    paddingVertical: heightToDp(0.75),
    paddingHorizontal: widthToDp(2.5),
    borderWidth: 1,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  summaryScroll: {
    marginBottom: heightToDp(5),
  },
  summaryContainer: {
    paddingLeft: widthToDp(5.33),
    paddingRight: widthToDp(5.33),
    paddingVertical: heightToDp(5),
    alignItems: "center",
  },
  summaryCard: {
    width: widthToDp(42),
    padding: widthToDp(4),
    borderRadius: 12,
    marginRight: widthToDp(2.67),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minHeight: heightToDp(12),
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: widthToDp(3.47),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: widthToDp(5.87),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
    lineHeight: widthToDp(6.4),
  },
  summaryCount: {
    fontSize: widthToDp(3.47),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginTop: "auto",
  },
  tabContainer: {
    flexDirection: "row",
    marginHorizontal: widthToDp(5.33),
    marginBottom: heightToDp(1),
    borderRadius: 8,
    padding: widthToDp(1),
  },
  tab: {
    flex: 1,
    paddingVertical: heightToDp(1.5),
    alignItems: "center",
    borderRadius: 6,
  },
  activeTab: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  tabText: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  activeTabText: {
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: widthToDp(5.33),
    paddingBottom: heightToDp(4),
  },
  invoiceCard: {
    borderRadius: 12,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  invoiceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: heightToDp(1),
  },
  invoiceNumber: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  orderNumber: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  statusBadge: {
    paddingHorizontal: widthToDp(2.67),
    paddingVertical: heightToDp(0.5),
    borderRadius: 12,
  },
  statusText: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  invoiceDetails: {
    marginTop: heightToDp(0.5),
  },
  amount: {
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  date: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  dueDateContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: heightToDp(0.5),
  },
  overdueText: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  daysText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(10),
  },
  emptyTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
    textAlign: "center",
  },
  emptyText: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
