import ImagePickerComponent from "@/components/ImagePicker";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { createRefundRequest } from "@/src/actions/refundActions";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { Order } from "@/src/types/orders";
import { getOrderItemPrice } from "@/src/utils/orderPriceUtils";
import { calculateRefundAmount } from "@/src/utils/refundUtils";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function RequestRefundScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { userProfile } = useUserProfile();
  const dispatch = useAppDispatch();

  // Determine if user is a customer
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;

  // Get orders from Redux store
  const { orders } = useAppSelector((state) => state.orders);
  const { loading } = useAppSelector((state) => state.refunds);

  const [order, setOrder] = useState<Order | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<{
    [order_item_id: string]: number;
  }>({});
  const [reason, setReason] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (!orderId) {
      Alert.alert("Error", "Order ID is required");
      router.back();
      return;
    }

    // Get order from Redux store
    const foundOrder = orders.find((order) => order.id === orderId);
    if (foundOrder) {
      setOrder(foundOrder);
      // Start with empty quantities - only add when user selects items
      setQuantities({});
    } else {
      Alert.alert("Error", "Order not found");
      router.back();
    }
  }, [orderId, orders]);

  const toggleItemSelection = (itemId: string) => {
    if (selectedItemIds.includes(itemId)) {
      setSelectedItemIds(selectedItemIds.filter((id) => id !== itemId));
      // Remove from quantities when deselected
      const newQuantities = { ...quantities };
      delete newQuantities[itemId];
      setQuantities(newQuantities);
    } else {
      setSelectedItemIds([...selectedItemIds, itemId]);
      // Add to quantities with full quantity
      const item = order?.order_items?.find((i) => i.id === itemId);
      if (item) {
        setQuantities({ ...quantities, [itemId]: item.quantity });
      }
    }
  };

  const updateQuantity = (itemId: string, newQuantity: number) => {
    const item = order?.order_items?.find((i) => i.id === itemId);
    if (!item) return;

    const maxQuantity = item.quantity;
    const quantity = Math.max(1, Math.min(newQuantity, maxQuantity));
    setQuantities({ ...quantities, [itemId]: quantity });
  };

  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (selectedItemIds.length === 0) {
      newErrors.items = "Please select at least one item to refund";
    }

    if (!reason.trim()) {
      newErrors.reason = "Please provide a reason for the refund";
    } else if (reason.trim().length < 10) {
      newErrors.reason = "Reason must be at least 10 characters";
    }

    if (selectedImages.length > 10) {
      newErrors.images = "Maximum 10 images allowed";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!order || !validateForm()) {
      return;
    }

    try {
      const refundAmount = calculateRefundAmount(
        order.order_items || [],
        selectedItemIds,
        quantities,
        isCustomer
      );

      // Only pass quantities for selected items to ensure only selected items are refunded
      const quantitiesForSelected = Object.fromEntries(
        selectedItemIds
          .filter((id) => quantities[id] != null)
          .map((id) => [id, quantities[id] as number])
      );

      const result = await dispatch(
        createRefundRequest({
          order_id: order.id,
          order_item_ids: selectedItemIds,
          quantities: quantitiesForSelected,
          reason: reason.trim(),
          image_uris: selectedImages,
        })
      ).unwrap();

      Alert.alert(
        "Success",
        "Your refund request has been submitted successfully. We will review it and get back to you soon.",
        [
          {
            text: "OK",
            onPress: () => {
              router.back();
            },
          },
        ]
      );
    } catch (error: any) {
      console.error("Error submitting refund request:", error);
      const errorMessage =
        error?.message || error || "Failed to submit refund request";
      Alert.alert("Error", errorMessage);
    }
  };

  const refundAmount = order
    ? calculateRefundAmount(
        order.order_items || [],
        selectedItemIds,
        quantities,
        isCustomer
      )
    : 0;

  if (!order) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.container}>
          <View style={styles.header}>
            <BackButton />
            <Text style={[styles.headerTitle, { color: colors.darkText }]}>
              Request Refund
            </Text>
            <View style={styles.placeholder} />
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton />
          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            Request Refund
          </Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Order Info */}
          <View style={styles.orderInfo}>
            <Text style={[styles.orderInfoTitle, { color: colors.darkText }]}>
              Order #{order.order_id || order.order_number}
            </Text>
            <Text
              style={[
                styles.orderInfoSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Select items you want to refund
            </Text>
          </View>

          {/* Items Selection */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Select Items
            </Text>
            {errors.items && (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errors.items}
              </Text>
            )}

            {order.order_items?.map((item) => {
              const isSelected = selectedItemIds.includes(item.id);
              const quantity = quantities[item.id] || item.quantity;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.itemCard,
                    isSelected && {
                      borderColor: colors.primary,
                      borderWidth: 2,
                    },
                  ]}
                  onPress={() => toggleItemSelection(item.id)}
                >
                  <View style={styles.itemContent}>
                    <View style={styles.itemCheckbox}>
                      <View
                        style={[
                          styles.checkbox,
                          isSelected && {
                            backgroundColor: colors.primary,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        {isSelected && (
                          <Text
                            style={[
                              styles.checkmark,
                              { color: colors.buttonText },
                            ]}
                          >
                            ✓
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.itemDetails}>
                      <Text
                        style={[styles.itemName, { color: colors.darkText }]}
                        numberOfLines={2}
                      >
                        {item.product_name}
                      </Text>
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
                      <Text
                        style={[styles.itemPrice, { color: colors.primary }]}
                      >
                        {formatCurrency(getOrderItemPrice(item, isCustomer))}{" "}
                        each
                      </Text>
                    </View>

                    {isSelected && (
                      <View style={styles.quantityControls}>
                        <TouchableOpacity
                          style={[
                            styles.quantityButton,
                            { backgroundColor: colors.primaryLight },
                          ]}
                          onPress={() => updateQuantity(item.id, quantity - 1)}
                        >
                          <Text
                            style={[
                              styles.quantityButtonText,
                              { color: colors.primary },
                            ]}
                          >
                            −
                          </Text>
                        </TouchableOpacity>
                        <Text
                          style={[
                            styles.quantityText,
                            { color: colors.darkText },
                          ]}
                        >
                          {quantity}
                        </Text>
                        <TouchableOpacity
                          style={[
                            styles.quantityButton,
                            { backgroundColor: colors.primaryLight },
                          ]}
                          onPress={() => updateQuantity(item.id, quantity + 1)}
                        >
                          <Text
                            style={[
                              styles.quantityButtonText,
                              { color: colors.primary },
                            ]}
                          >
                            +
                          </Text>
                        </TouchableOpacity>
                        <Text
                          style={[
                            styles.maxQuantity,
                            { color: colors.secondaryText },
                          ]}
                        >
                          / {item.quantity}
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Refund Amount */}
          {selectedItemIds.length > 0 && (
            <View style={styles.refundAmountContainer}>
              <Text
                style={[styles.refundAmountLabel, { color: colors.darkText }]}
              >
                Estimated Refund Amount:
              </Text>
              <Text style={[styles.refundAmount, { color: colors.primary }]}>
                {formatCurrency(refundAmount)}
              </Text>
            </View>
          )}

          {/* Reason */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Reason for Refund *
            </Text>
            {errors.reason && (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errors.reason}
              </Text>
            )}
            <TextInput
              style={[
                styles.reasonInput,
                {
                  backgroundColor: colors.background,
                  borderColor: errors.reason
                    ? colors.danger
                    : colors.dividerColor,
                  color: colors.darkText,
                },
              ]}
              placeholder="Please explain why you want a refund..."
              placeholderTextColor={colors.secondaryText}
              value={reason}
              onChangeText={(text) => {
                setReason(text);
                if (errors.reason) {
                  setErrors({ ...errors, reason: "" });
                }
              }}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />
          </View>

          {/* Images */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Upload Images (Optional, Max 10)
            </Text>
            {errors.images && (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errors.images}
              </Text>
            )}
            <ImagePickerComponent
              images={selectedImages}
              onImagesChange={setSelectedImages}
              maxImages={10}
              error={errors.images}
            />
          </View>

          {/* Submit Button */}
          <View style={styles.submitContainer}>
            <CustomButton
              title={loading ? "Submitting..." : "Submit Refund Request"}
              onPress={handleSubmit}
              loading={loading}
              disabled={loading || selectedItemIds.length === 0}
            />
          </View>
        </ScrollView>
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
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  placeholder: {
    width: widthToDp(11),
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: heightToDp(5),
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
  orderInfo: {
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginBottom: heightToDp(1),
  },
  orderInfoTitle: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  orderInfoSubtitle: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  section: {
    paddingHorizontal: widthToDp(5),
    marginBottom: heightToDp(3),
  },
  sectionTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1.5),
  },
  errorText: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  itemCard: {
    backgroundColor: "#fff",
    borderRadius: widthToDp(3),
    padding: widthToDp(4),
    marginBottom: heightToDp(1.5),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  itemContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  itemCheckbox: {
    marginRight: widthToDp(3),
  },
  checkbox: {
    width: widthToDp(6),
    height: widthToDp(6),
    borderRadius: widthToDp(1.5),
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  checkmark: {
    fontSize: widthToDp(4),
    fontWeight: "bold",
  },
  itemDetails: {
    flex: 1,
  },
  itemName: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  itemSku: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  itemPrice: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: widthToDp(2),
  },
  quantityButton: {
    width: widthToDp(8),
    height: widthToDp(8),
    borderRadius: widthToDp(2),
    justifyContent: "center",
    alignItems: "center",
  },
  quantityButtonText: {
    fontSize: widthToDp(5),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  quantityText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginHorizontal: widthToDp(2),
    minWidth: widthToDp(6),
    textAlign: "center",
  },
  maxQuantity: {
    fontSize: widthToDp(3.2),
    fontFamily: "Poppins",
    marginLeft: widthToDp(1),
  },
  refundAmountContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginBottom: heightToDp(2),
    backgroundColor: "#F9FAFB",
    marginHorizontal: widthToDp(5),
    borderRadius: widthToDp(3),
  },
  refundAmountLabel: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  refundAmount: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  reasonInput: {
    borderWidth: 1,
    borderRadius: widthToDp(3),
    padding: widthToDp(4),
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
    minHeight: heightToDp(15),
  },
  submitContainer: {
    paddingHorizontal: widthToDp(5),
    marginTop: heightToDp(2),
    marginBottom: heightToDp(3),
  },
});
