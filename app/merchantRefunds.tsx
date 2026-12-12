import { imagePath } from "@/assets/images/imagepath";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { fetchMerchantRefundRequests } from "@/src/actions/refundActions";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { RefundRequestWithItems } from "@/src/types/refunds";
import { displayNameForCustomer } from "@/src/utils/customerAccountDeletion";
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
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function MerchantRefundsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { userProfile } = useUserProfile();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRefund, setSelectedRefund] =
    useState<RefundRequestWithItems | null>(null);

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["50%", "75%"], []);

  // Get merchant refund requests from Redux store
  const { merchantRefundRequests, loading, error } = useAppSelector(
    (state) => state.refunds
  );

  // Fetch merchant refund requests on component mount
  useEffect(() => {
    if (userProfile && userProfile.user_type === "merchant") {
      dispatch(fetchMerchantRefundRequests());
    }
  }, [dispatch, userProfile]);

  const handleDismissBottomSheet = useCallback(() => {
    setSelectedRefund(null);
  }, []);

  const handleBackPress = () => {
    router.back();
  };

  const handleNotificationPress = () => {
    router.push("/NotificationScreen");
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchMerchantRefundRequests()).unwrap();
    } catch (error) {
      console.error("Error refreshing refund requests:", error);
    } finally {
      setRefreshing(false);
    }
  };

  // Sort refund requests so newest appear first
  const sortedRefunds = useMemo(
    () =>
      [...merchantRefundRequests].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    [merchantRefundRequests]
  );

  const renderRefundCard = (refund: RefundRequestWithItems) => (
    <View key={refund.id} style={styles.refundCard}>
      <View style={styles.refundHeader}>
        <View style={styles.refundInfo}>
          <Text
            numberOfLines={1}
            style={[styles.refundOrderNumber, { color: colors.text }]}
          >
            Order #
            {(refund.order as any)?.order_id ||
              (refund.order as any)?.order_number ||
              "N/A"}
          </Text>
          <Text style={[styles.refundDate, { color: colors.secondaryText }]}>
            {new Date(refund.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View
          style={[styles.statusContainer, { backgroundColor: "#10B98115" }]}
        >
          <Text style={[styles.refundStatus, { color: "#10B981" }]}>
            Approved
          </Text>
        </View>
      </View>

      <View style={styles.refundDetails}>
        <Text style={[styles.refundAmount, { color: colors.text }]}>
          Refund Amount:{" "}
          {formatCurrency(
            (refund as any).merchant_refund_amount ?? refund.refund_amount
          )}
        </Text>
        {(refund.order as any)?.delivery_address_name && (
          <View style={styles.customerInfo}>
            <Text
              style={[styles.customerLabel, { color: colors.secondaryText }]}
            >
              Customer:
            </Text>
            <Text style={[styles.customerName, { color: colors.text }]}>
              {displayNameForCustomer({
                snapshotName: (refund.order as any)?.delivery_address_name,
                name: (refund.order as any)?.customer_name,
              })}
            </Text>
          </View>
        )}
        <Text
          style={[styles.refundReason, { color: colors.secondaryText }]}
          numberOfLines={2}
        >
          Reason: {refund.reason}
        </Text>
      </View>

      {refund.refund_request_items &&
        refund.refund_request_items.length > 0 && (
          <View style={styles.refundItems}>
            <Text style={[styles.itemsLabel, { color: colors.secondaryText }]}>
              Items ({refund.refund_request_items.length}):
            </Text>
            {refund.refund_request_items.slice(0, 2).map((item) => (
              <View key={item.id} style={styles.refundItem}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemName, { color: colors.text }]}>
                    {item.order_item?.product_name || "Item"}
                  </Text>
                  <Text
                    style={[
                      styles.itemDetails,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Qty: {item.quantity} ×{" "}
                    {formatCurrency(
                      ((item as any).merchant_refund_amount ??
                        item.refund_amount) / item.quantity
                    )}
                  </Text>
                </View>
                <Text style={[styles.itemAmount, { color: colors.primary }]}>
                  {formatCurrency(
                    (item as any).merchant_refund_amount ?? item.refund_amount
                  )}
                </Text>
              </View>
            ))}
            {refund.refund_request_items.length > 2 && (
              <Pressable
                onPress={() => {
                  setSelectedRefund(refund);
                  bottomSheetModalRef.current?.present();
                }}
              >
                <Text style={[styles.moreItems, { color: colors.primary }]}>
                  +{refund.refund_request_items.length - 2} more items
                </Text>
              </Pressable>
            )}
          </View>
        )}

      {refund.admin_notes && (
        <View style={styles.adminNotes}>
          <Text
            style={[styles.adminNotesLabel, { color: colors.secondaryText }]}
          >
            Admin Notes:
          </Text>
          <Text style={[styles.adminNotesText, { color: colors.text }]}>
            {refund.admin_notes}
          </Text>
        </View>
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
            Approved Refunds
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

        {/* Refund Requests List */}
        {loading && merchantRefundRequests.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
              Loading refund requests...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {error}
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={() => dispatch(fetchMerchantRefundRequests())}
            >
              <Text
                style={[styles.retryButtonText, { color: colors.buttonText }]}
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : sortedRefunds.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              No approved refund requests found
            </Text>
            <Text
              style={[styles.emptySubtext, { color: colors.secondaryText }]}
            >
              Approved refunds for your products will appear here
            </Text>
          </View>
        ) : (
          <FlatList
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            data={sortedRefunds}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => renderRefundCard(item)}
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
          />
        )}
      </ThemedView>

      {/* Refund Items Bottom Sheet */}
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
              Refund Items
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
          {selectedRefund?.refund_request_items?.map((item) => (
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
                    { color: colors.darkText },
                  ]}
                >
                  {item.order_item?.product_name || "Item"}
                </Text>
                {item.order_item?.sku && (
                  <Text
                    style={[
                      styles.bottomSheetItemSku,
                      { color: colors.secondaryText },
                    ]}
                  >
                    SKU: {item.order_item.sku}
                  </Text>
                )}
                <Text
                  style={[
                    styles.bottomSheetItemQuantity,
                    { color: colors.secondaryText },
                  ]}
                >
                  Quantity: {item.quantity}
                </Text>
              </View>
              <Text
                style={[styles.bottomSheetItemPrice, { color: colors.primary }]}
              >
                {formatCurrency(
                  (item as any).merchant_refund_amount ?? item.refund_amount
                )}
              </Text>
            </View>
          ))}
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
  scrollView: {
    flex: 1,
    marginTop: heightToDp(3),
  },
  scrollContent: {
    paddingBottom: heightToDp(10),
  },
  refundCard: {
    backgroundColor: "#fff",
    borderRadius: widthToDp(3),
    padding: widthToDp(5),
    marginBottom: heightToDp(2.5),
    marginHorizontal: widthToDp(5),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.04)",
  },
  refundHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: heightToDp(1.5),
    paddingBottom: heightToDp(1),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.06)",
  },
  refundInfo: {
    flex: 1,
    marginRight: widthToDp(2),
  },
  refundOrderNumber: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    letterSpacing: 0.5,
    marginBottom: heightToDp(0.3),
  },
  refundDate: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    fontWeight: "400",
  },
  statusContainer: {
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(0.8),
    borderRadius: widthToDp(2),
  },
  refundStatus: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
    textTransform: "capitalize",
  },
  refundDetails: {
    marginBottom: heightToDp(1.5),
    paddingVertical: heightToDp(0.5),
  },
  refundAmount: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  customerInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: heightToDp(0.5),
  },
  customerLabel: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "400",
    marginRight: widthToDp(1),
  },
  customerName: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "600",
  },
  refundReason: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "400",
    lineHeight: heightToDp(2.2),
  },
  refundItems: {
    marginBottom: heightToDp(1.5),
    backgroundColor: "#F9FAFB",
    borderRadius: widthToDp(2),
    padding: widthToDp(3),
  },
  itemsLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.8),
  },
  refundItem: {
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
    marginRight: widthToDp(2),
  },
  itemDetails: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    fontWeight: "400",
    marginTop: heightToDp(0.2),
  },
  itemAmount: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  moreItems: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    fontWeight: "500",
    textAlign: "center",
    fontStyle: "italic",
    marginTop: heightToDp(0.5),
  },
  adminNotes: {
    marginTop: heightToDp(1),
    paddingTop: heightToDp(1),
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.06)",
  },
  adminNotesLabel: {
    fontSize: widthToDp(3.5),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  adminNotesText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "400",
    lineHeight: heightToDp(2.2),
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
    textAlign: "center",
    marginBottom: heightToDp(2),
    fontFamily: "Poppins",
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
    fontFamily: "Poppins",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
    paddingHorizontal: widthToDp(10),
  },
  emptyText: {
    fontSize: widthToDp(4.5),
    textAlign: "center",
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  emptySubtext: {
    fontSize: widthToDp(3.5),
    textAlign: "center",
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
});
