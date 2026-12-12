import { formatCurrency } from "@/constants/functions";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { fetchInvoiceDetails } from "../src/actions/invoicesActions";
import { useAppDispatch } from "../src/store/hooks";
import { Invoice, OrderItem } from "../src/types/orders";

export default function InvoiceDetailScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { user, userProfile, isAuthenticated } = useUserProfile();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams();
  const invoiceId = params.invoiceId as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (invoiceId && user) {
      fetchInvoice();
    }
  }, [invoiceId, user]);

  const fetchInvoice = async () => {
    if (!invoiceId) return;
    setLoading(true);
    try {
      const result = await dispatch(fetchInvoiceDetails(invoiceId)).unwrap();
      setInvoice(result);
    } catch (error) {
      console.error("Error fetching invoice details:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return colors.success;
      case "overdue":
        return colors.danger;
      case "pending":
        return colors.warning;
      default:
        return colors.secondaryText;
    }
  };

  const getStatusBackgroundColor = (status: string) => {
    switch (status) {
      case "paid":
        return colors.success + "20";
      case "overdue":
        return colors.danger + "20";
      case "pending":
        return colors.warning + "20";
      default:
        return colors.primaryLight;
    }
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
            Loading invoice...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!invoice) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backBtn, { borderColor: colors.borderColor }]}
          >
            <Text style={{ color: colors.primary }}>Back</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            Invoice Details
          </Text>
          <View style={{ width: widthToDp(16) }} />
        </View>
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.darkText }]}>
            Invoice not found
          </Text>
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            The invoice you're looking for doesn't exist or you don't have
            access to it.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const order = invoice.order as any;
  const orderItems = order?.order_items || [];
  const refundRequest = order?.refund_request as any;
  const isRefunded = order?.status === "refund_approved" && refundRequest;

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
          Invoice Details
        </Text>
        <View style={{ width: widthToDp(16) }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Invoice Header Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
            },
          ]}
        >
          <View style={styles.invoiceHeader}>
            <View>
              <Text style={[styles.invoiceNumber, { color: colors.darkText }]}>
                {invoice.invoice_number}
              </Text>
              {order?.order_id || order?.order_number ? (
                <Text style={[styles.orderLink, { color: colors.primary }]}>
                  Order: #{order?.order_id || order?.order_number}
                </Text>
              ) : null}
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusBackgroundColor(invoice.status) },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor(invoice.status) },
                ]}
              >
                {invoice.status.charAt(0).toUpperCase() +
                  invoice.status.slice(1)}
              </Text>
            </View>
          </View>

          <View style={styles.invoiceInfo}>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.secondaryText }]}>
                Invoice Date:
              </Text>
              <Text style={[styles.infoValue, { color: colors.darkText }]}>
                {new Date(invoice.created_at).toLocaleDateString()}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.secondaryText }]}>
                Due Date:
              </Text>
              <Text style={[styles.infoValue, { color: colors.darkText }]}>
                {new Date(invoice.due_date).toLocaleDateString()}
              </Text>
            </View>
            {invoice.payment_date && (
              <View style={styles.infoRow}>
                <Text
                  style={[styles.infoLabel, { color: colors.secondaryText }]}
                >
                  Payment Date:
                </Text>
                <Text style={[styles.infoValue, { color: colors.success }]}>
                  {new Date(invoice.payment_date).toLocaleDateString()}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Order Items */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Items
          </Text>
          {orderItems.map((item: OrderItem) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text
                  style={[styles.itemName, { color: colors.darkText }]}
                  numberOfLines={2}
                >
                  {item.product_name}
                </Text>
                <Text
                  style={[styles.itemMeta, { color: colors.secondaryText }]}
                >
                  Qty: {item.quantity} ×{" "}
                  {/* Using product_price (merchant price) - invoiceDetail is merchant-only */}
                  {formatCurrency(item.product_price.toFixed(2))}
                </Text>
              </View>
              {/* Using total_price (merchant total) - invoiceDetail is merchant-only */}
              <Text style={[styles.itemTotal, { color: colors.darkText }]}>
                {formatCurrency(item.total_price.toFixed(2))}
              </Text>
            </View>
          ))}
        </View>

        {/* Invoice Summary */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            Summary
          </Text>
          {/* Calculate merchant total from items (sum of total_price) */}
          {(() => {
            const merchantItemsTotal = orderItems.reduce(
              (sum: number, item: OrderItem) => sum + item.total_price,
              0
            );
            return (
              <>
                <View style={styles.summaryRow}>
                  <Text
                    style={[
                      styles.summaryLabel,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Items Total:
                  </Text>
                  <Text
                    style={[styles.summaryValue, { color: colors.darkText }]}
                  >
                    {formatCurrency(merchantItemsTotal.toFixed(2))}
                  </Text>
                </View>
                {isRefunded && (
                  <>
                    <View
                      style={[
                        styles.summaryDivider,
                        { backgroundColor: colors.borderColor },
                      ]}
                    />
                    <View style={styles.summaryRow}>
                      <Text
                        style={[
                          styles.summaryLabel,
                          { color: colors.secondaryText },
                        ]}
                      >
                        Original Invoice Amount:
                      </Text>
                      <Text
                        style={[
                          styles.summaryValue,
                          { color: colors.darkText },
                        ]}
                      >
                        {formatCurrency(invoice.invoice_amount.toFixed(2))}
                      </Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text
                        style={[styles.summaryLabel, { color: colors.danger }]}
                      >
                        Refunded Amount:
                      </Text>
                      <Text
                        style={[styles.summaryValue, { color: colors.danger }]}
                      >
                        -
                        {formatCurrency(
                          (refundRequest?.merchant_refund_amount || 0).toFixed(
                            2
                          )
                        )}
                      </Text>
                    </View>
                  </>
                )}
                <View
                  style={[
                    styles.summaryDivider,
                    { backgroundColor: colors.borderColor },
                  ]}
                />
                <View style={styles.summaryRow}>
                  <Text
                    style={[
                      styles.summaryTotalLabel,
                      { color: colors.darkText },
                    ]}
                  >
                    {isRefunded ? "Final Amount:" : "Total Amount:"}
                  </Text>
                  {/* Show merchant_refund_amount for refunded invoices, otherwise merchant items total */}
                  <Text
                    style={[
                      styles.summaryTotalValue,
                      { color: colors.primary },
                    ]}
                  >
                    {isRefunded
                      ? formatCurrency(
                          (
                            invoice.invoice_amount -
                            (refundRequest?.merchant_refund_amount || 0)
                          ).toFixed(2)
                        )
                      : formatCurrency(merchantItemsTotal.toFixed(2))}
                  </Text>
                </View>
                <View style={styles.noteContainer}>
                  <Text
                    style={[styles.noteText, { color: colors.secondaryText }]}
                  >
                    {isRefunded
                      ? "Note: Refunded amount shows what you receive back (merchant price)."
                      : "Note: Invoice shows only product prices. Delivery fees and discounts are handled separately."}
                  </Text>
                </View>
              </>
            );
          })()}
        </View>

        {/* Order Details Link */}
        {order && (
          <TouchableOpacity
            style={[
              styles.orderLinkCard,
              {
                backgroundColor: colors.primary + "10",
                borderColor: colors.primary,
              },
            ]}
            onPress={() => {
              router.push({
                pathname: "/orderDetail",
                params: { orderId: order.id },
              });
            }}
          >
            <Text style={[styles.orderLinkText, { color: colors.primary }]}>
              View Order Details →
            </Text>
          </TouchableOpacity>
        )}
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
  headerTitle: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: widthToDp(5.33),
    paddingBottom: heightToDp(4),
  },
  card: {
    borderRadius: 12,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
    borderWidth: 1,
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
    marginBottom: heightToDp(2),
  },
  invoiceNumber: {
    fontSize: widthToDp(5.33),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  orderLink: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  statusBadge: {
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(0.75),
    borderRadius: 12,
  },
  statusText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  invoiceInfo: {
    marginTop: heightToDp(1),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1),
  },
  infoLabel: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  infoValue: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  sectionTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5),
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: heightToDp(1.5),
    paddingBottom: heightToDp(1.5),
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  itemInfo: {
    flex: 1,
    marginRight: widthToDp(2),
  },
  itemName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  itemMeta: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  itemTotal: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1),
  },
  summaryLabel: {
    fontSize: widthToDp(3.73),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  summaryValue: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  summaryDivider: {
    height: 1,
    marginVertical: heightToDp(1),
  },
  summaryTotalLabel: {
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  summaryTotalValue: {
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  noteContainer: {
    marginTop: heightToDp(1.5),
    padding: widthToDp(3),
    borderRadius: 8,
    backgroundColor: "#f9f9f9",
  },
  noteText: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    fontStyle: "italic",
  },
  orderLinkCard: {
    borderRadius: 12,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
    borderWidth: 1,
    alignItems: "center",
  },
  orderLinkText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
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
