import { formatCurrency } from "@/constants/functions";
import { Image } from "expo-image";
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
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import { OrderItem } from "../src/types/orders";

interface OrderWithItems {
  id: string;
  status: string;
  total_amount: number;
  created_at: string;
  order_items: OrderItem[];
}

interface ProductSalesData {
  product_id: string;
  product_name: string;
  product_image_urls?: string[];
  totalQuantitySold: number;
  totalRevenue: number;
  orderCount: number;
}

export default function MostSoldItemsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { user, userProfile, isAuthenticated } = useUserProfile();

  const params = useLocalSearchParams<{
    startDate?: string;
    endDate?: string;
  }>();

  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/onboarding/login");
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (user && userProfile?.user_type === "merchant") {
      fetchCompletedOrders();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userProfile, params.startDate, params.endDate]);

  const fetchCompletedOrders = async () => {
    if (!user) return;
    setLoading(true);
    try {
      let query = supabase
        .from("orders")
        .select(`id, status, total_amount, created_at, order_items(*)`)
        .contains("merchant_ids", [user.id])
        .eq("status", "completed");

      // Apply date range filter if provided
      if (params.startDate && params.endDate) {
        const startDateISO = params.startDate;
        const endDateISO = params.endDate;
        query = query
          .gte("created_at", startDateISO)
          .lte("created_at", endDateISO);
      }

      query = query.order("created_at", { ascending: false });

      const { data: ordersData, error } = await query;

      if (error) {
        console.error("Error fetching completed orders:", error);
        return;
      }

      // Get all product IDs from order items
      const allProductIds = new Set<string>();
      ordersData?.forEach((order: any) => {
        (order.order_items || []).forEach((item: any) => {
          if (item.product_id) {
            allProductIds.add(item.product_id);
          }
        });
      });

      // Fetch products to verify ownership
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
        ordersData
          ?.map((order: any) => {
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
          })
          .filter((order: any) => order.order_items.length > 0) || [];

      setOrders((ordersWithFilteredItems as unknown as OrderWithItems[]) || []);
    } finally {
      setLoading(false);
    }
  };

  // Aggregate products by product_id
  const productSalesData = useMemo(() => {
    const productMap = new Map<string, ProductSalesData>();

    // Flatten all order items
    orders.forEach((order) => {
      order.order_items.forEach((item) => {
        const existing = productMap.get(item.product_id);

        if (existing) {
          existing.totalQuantitySold += item.quantity;
          existing.totalRevenue += item.total_price;
          existing.orderCount += 1;
        } else {
          productMap.set(item.product_id, {
            product_id: item.product_id,
            product_name: item.product_name,
            product_image_urls: item.product_image_urls,
            totalQuantitySold: item.quantity,
            totalRevenue: item.total_price,
            orderCount: 1,
          });
        }
      });
    });

    // Convert to array and sort by totalQuantitySold descending
    return Array.from(productMap.values()).sort(
      (a, b) => b.totalQuantitySold - a.totalQuantitySold
    );
  }, [orders]);

  const totalItemsSold = useMemo(() => {
    return productSalesData.reduce(
      (sum, product) => sum + product.totalQuantitySold,
      0
    );
  }, [productSalesData]);

  const renderItem = ({
    item,
    index,
  }: {
    item: ProductSalesData;
    index: number;
  }) => {
    const rank = index + 1;
    const imageUrl =
      item.product_image_urls && item.product_image_urls.length > 0
        ? item.product_image_urls[0]
        : null;

    return (
      <View
        style={[
          styles.itemRow,
          {
            backgroundColor: colors.background,
            borderColor: colors.borderColor,
          },
        ]}
      >
        <View style={styles.rankContainer}>
          <View
            style={[
              styles.rankBadge,
              {
                backgroundColor:
                  rank <= 3 ? colors.primary + "20" : colors.borderColor + "40",
              },
            ]}
          >
            <Text
              style={[
                styles.rankText,
                {
                  color: rank <= 3 ? colors.primary : colors.secondaryText,
                },
              ]}
            >
              #{rank}
            </Text>
          </View>
        </View>

        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.productImage}
            contentFit="cover"
          />
        ) : (
          <View
            style={[
              styles.productImagePlaceholder,
              { backgroundColor: colors.borderColor + "40" },
            ]}
          >
            <Text
              style={[styles.placeholderText, { color: colors.secondaryText }]}
            >
              📦
            </Text>
          </View>
        )}

        <View style={styles.itemMain}>
          <Text
            style={[styles.itemName, { color: colors.darkText }]}
            numberOfLines={2}
          >
            {item.product_name}
          </Text>
          <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
            {item.orderCount} {item.orderCount === 1 ? "order" : "orders"}
          </Text>
        </View>

        <View style={styles.itemFigures}>
          <Text style={[styles.qtyText, { color: colors.primary }]}>
            {item.totalQuantitySold}{" "}
            {item.totalQuantitySold === 1 ? "item" : "items"}
          </Text>
          <Text style={[styles.priceText, { color: colors.darkText }]}>
            {formatCurrency(item.totalRevenue.toFixed(2))}
          </Text>
        </View>
      </View>
    );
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
          Most Sold Items
        </Text>
        <View style={{ width: widthToDp(16) }} />
      </View>

      <View
        style={[styles.summaryCard, { backgroundColor: colors.primary + "10" }]}
      >
        <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
          Total Items Sold
        </Text>
        <Text style={[styles.summaryValue, { color: colors.primary }]}>
          {totalItemsSold}
        </Text>
      </View>

      <FlatList
        data={productSalesData}
        keyExtractor={(item) => item.product_id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshing={loading}
        onRefresh={fetchCompletedOrders}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: colors.darkText }]}>
              No sold items yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Completed order items will appear here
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
    alignItems: "center",
  },
  rankContainer: {
    marginRight: widthToDp(2),
  },
  rankBadge: {
    width: widthToDp(10),
    height: widthToDp(10),
    borderRadius: widthToDp(5),
    justifyContent: "center",
    alignItems: "center",
  },
  rankText: {
    fontSize: widthToDp(3.2),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  productImage: {
    width: widthToDp(16),
    height: widthToDp(16),
    borderRadius: 8,
    marginRight: widthToDp(3),
  },
  productImagePlaceholder: {
    width: widthToDp(16),
    height: widthToDp(16),
    borderRadius: 8,
    marginRight: widthToDp(3),
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: widthToDp(6),
  },
  itemMain: {
    flex: 1,
    marginRight: widthToDp(2),
  },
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
  itemFigures: {
    alignItems: "flex-end",
  },
  qtyText: {
    fontSize: widthToDp(3.73),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25),
  },
  priceText: {
    fontSize: widthToDp(3.73),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  emptyState: {
    alignItems: "center",
    marginTop: heightToDp(6),
  },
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
