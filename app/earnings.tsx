import { formatCurrency } from "@/constants/functions";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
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
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { getMerchantRefundAmount } from "../src/actions/invoicesActions";
import { Invoice } from "../src/types/orders";

type InvoiceWithOrder = Invoice & {
  order?: {
    status?: string;
    refund_request?: { refund_request_items?: Array<{ merchant_refund_amount?: number; order_item?: { product?: { user_id?: string } } }> };
  } | null;
};

export default function EarningsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { user, userProfile, isAuthenticated } = useUserProfile();
  const params = useLocalSearchParams<{ startDate?: string; endDate?: string }>();

  const getInitialDateRange = () => {
    const parsedStart = params.startDate ? new Date(params.startDate) : null;
    const parsedEnd = params.endDate ? new Date(params.endDate) : null;
    if (parsedStart && parsedEnd && !isNaN(parsedStart.getTime()) && !isNaN(parsedEnd.getTime())) {
      const start = new Date(parsedStart);
      start.setHours(0, 0, 0, 0);
      const end = new Date(parsedEnd);
      end.setHours(23, 59, 59, 999);
      return { startDate: start, endDate: end };
    }
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
    return { startDate: start, endDate: end };
  };

  const [invoices, setInvoices] = useState<InvoiceWithOrder[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateRange, setDateRange] = useState(getInitialDateRange());

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (user && userProfile?.user_type === "merchant") {
      fetchInvoiceEarnings();
    }
  }, [user, userProfile, dateRange.startDate, dateRange.endDate]);

  const fetchInvoiceEarnings = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Normalize date boundaries (start: 00:00, end: 23:59:59.999) for consistent range filtering
      const startDateNorm = new Date(dateRange.startDate);
      startDateNorm.setHours(0, 0, 0, 0);
      const endDateNorm = new Date(dateRange.endDate);
      endDateNorm.setHours(23, 59, 59, 999);
      const startMs = startDateNorm.getTime();
      const endMs = endDateNorm.getTime();

      // Fetch all paid invoices (no date filter); filter client-side by date range
      const { data, error } = await supabase
        .from("invoices")
        .select(
          `
          id,
          order_id,
          merchant_id,
          invoice_number,
          invoice_amount,
          status,
          due_date,
          payment_date,
          created_at,
          updated_at,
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
        .eq("status", "paid")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching invoices:", error);
        return;
      }

      // Client-side filter: keep invoices where payment_date or created_at falls in date range
      const inDateRange = (inv: { payment_date?: string | null; created_at?: string }) => {
        const d = inv.payment_date || inv.created_at;
        if (!d) return false;
        const t = new Date(d).getTime();
        return t >= startMs && t <= endMs;
      };

      const rawInvoices = ((data as unknown as any[]) || [])
        .filter(inDateRange)
        .map((invoice) => {
          const normalizedOrder = Array.isArray(invoice.order)
            ? invoice.order[0]
            : invoice.order;
          return { ...invoice, order: normalizedOrder } as InvoiceWithOrder;
        });
      setInvoices(rawInvoices);
    } finally {
      setLoading(false);
    }
  };

  const getEffectiveAmount = (invoice: InvoiceWithOrder): number => {
    const baseAmount = Number(invoice.invoice_amount || 0);
    if (invoice.order?.status === "refund_approved" && user?.id) {
      return baseAmount - getMerchantRefundAmount(invoice.order?.refund_request, user.id);
    }
    return baseAmount;
  };

  const totalEarnings = useMemo(() => {
    return invoices.reduce((sum, invoice) => sum + Math.max(0, getEffectiveAmount(invoice)), 0);
  }, [invoices, user?.id]);

  const renderItem = ({
    item,
  }: {
    item: InvoiceWithOrder;
  }) => (
    <View
      style={[
        styles.itemRow,
        { backgroundColor: colors.background, borderColor: colors.borderColor },
      ]}
    >
      <View style={styles.itemMain}>
        <Text
          style={[styles.itemName, { color: colors.darkText }]}
          numberOfLines={1}
        >
          {item.invoice_number}
        </Text>
        <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
          {new Date(
            item.payment_date || item.created_at
          ).toLocaleDateString()}
        </Text>
      </View>
      <View style={styles.itemFigures}>
        <Text style={[styles.priceText, { color: colors.darkText }]}>
          {formatCurrency(Math.max(0, getEffectiveAmount(item)).toFixed(2))}
        </Text>
      </View>
    </View>
  );

  const handleDateRangeApply = (startDate: Date, endDate: Date) => {
    const adjustedStartDate = new Date(startDate);
    adjustedStartDate.setHours(0, 0, 0, 0);
    const adjustedEndDate = new Date(endDate);
    adjustedEndDate.setHours(23, 59, 59, 999);
    setDateRange({ startDate: adjustedStartDate, endDate: adjustedEndDate });
    setShowDatePicker(false);
  };

  const formatDateRange = () => {
    const formatDate = (date: Date): string =>
      date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `${formatDate(dateRange.startDate)} - ${formatDate(dateRange.endDate)}`;
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { borderColor: colors.borderColor }]}
        >
          <Text style={{ color: colors.primary }}>Back</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Earnings
        </Text>
        <TouchableOpacity onPress={() => setShowDatePicker(true)}>
          <Text style={{ color: colors.primary, fontSize: widthToDp(3.2) }}>
            {formatDateRange()}
          </Text>
        </TouchableOpacity>
      </View>

      <DateRangePicker
        visible={showDatePicker}
        startDate={dateRange.startDate}
        endDate={dateRange.endDate}
        onApply={handleDateRangeApply}
        onCancel={() => setShowDatePicker(false)}
      />

      <View
        style={[styles.summaryCard, { backgroundColor: colors.primary + "10" }]}
      >
        <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
          Total Earnings
        </Text>
        <Text style={[styles.summaryValue, { color: colors.primary }]}>
          {formatCurrency(totalEarnings.toFixed(2))}
        </Text>
      </View>

      <FlatList
        data={invoices}
        keyExtractor={(it) => it.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshing={loading}
        onRefresh={fetchInvoiceEarnings}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: colors.darkText }]}>
              No invoice earnings yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Paid invoices in this period will appear here
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  summaryCard: {
    marginHorizontal: widthToDp(5.33),
    marginBottom: heightToDp(1.5),
    padding: widthToDp(4),
    borderRadius: 12,
  },
  summaryLabel: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  summaryValue: {
    fontSize: widthToDp(6.4),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  listContent: {
    paddingHorizontal: widthToDp(5.33),
    paddingBottom: heightToDp(4),
  },
  itemRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: widthToDp(4),
    marginBottom: heightToDp(1.5),
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemMain: { flex: 1, marginRight: widthToDp(2) },
  itemName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  itemMeta: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  itemFigures: { alignItems: "flex-end" },
  qtyText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  priceText: {
    fontSize: widthToDp(3.73),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  emptyState: { alignItems: "center", marginTop: heightToDp(6) },
  emptyTitle: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  emptyText: {
    fontSize: widthToDp(3.73),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
});
