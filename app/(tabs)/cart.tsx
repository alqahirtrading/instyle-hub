import { CartHeader } from "@/components/CartHeader";
import { CartItem } from "@/components/CartItem";
import { CartSummary } from "@/components/CartSummary";
import { CheckoutButton } from "@/components/CheckoutButton";
import GuestCheckoutModal from "@/components/GuestCheckoutModal";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { useCart } from "@/hooks/useCart";
import { useDeliveryFee } from "@/hooks/useDeliveryFee";
import { useMinimumOrder } from "@/hooks/useMinimumOrder";

import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { router } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export default function CartScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [showInternationalModal, setShowInternationalModal] = useState(false);
  const [showGuestCheckoutModal, setShowGuestCheckoutModal] = useState(false);

  // Dev mode state
  const [isDevMode] = useState(__DEV__); // Only show in development

  // Center point is handled by useDeliveryFee hook - no need to select it here

  // Use the user profile hook to get user data
  const {
    userProfile,
    isAuthenticated,
    isGuest: authIsGuest,
    user,
    hasRealSession,
  } = useUserProfile();

  const isMerchant = useMemo(
    () =>
      Boolean(
        hasRealSession &&
          !authIsGuest &&
          user?.id &&
          user.id !== "guest" &&
          userProfile?.user_type === "merchant",
      ),
    [hasRealSession, authIsGuest, user?.id, userProfile?.user_type],
  );

  // Determine if user is a customer
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;

  // Use the cart hook to get cart data
  const {
    items: cartItems,
    total,
    subtotal,
    incrementItemQuantity,
    decrementItemQuantity,
    removeItemFromCart,
    isGuest,
  } = useCart();

  // Use the delivery fee hook to calculate dynamic delivery fees
  const {
    deliveryFee,
    isFreeShipping,
    distanceKm,
    zone,
    message,
    requiresAdminApproval,
    isLoading: deliveryLoading,
    error: deliveryError,
  } = useDeliveryFee(subtotal);

  // Fetch minimum order value
  const { minimumOrder, isLoading: minimumOrderLoading } = useMinimumOrder();

  // Center point is already cached in Redux and will be used automatically by useDeliveryFee hook
  // No need to refetch on every mount - this eliminates unnecessary database calls

  // Merchants are redirected to My Products screen from splash screen
  // No need for additional redirects here

  // Memoize helper functions to prevent recreation on every render
  const getAvailableQuantity = useCallback((item: any) => {
    if (item.product.has_variants && item.selectedVariant) {
      return item.selectedVariant.quantity;
    }
    return item.product.quantity;
  }, []);

  // Memoize helper function to check if item is at max quantity
  const isAtMaxQuantity = useCallback(
    (item: any) => {
      return item.quantity >= getAvailableQuantity(item);
    },
    [getAvailableQuantity],
  );

  // Memoize event handlers to prevent recreation on every render
  const handleIncrement = useCallback(
    (id: string) => {
      const item = cartItems.find((item) => item.id === id);
      if (item) {
        if (isAtMaxQuantity(item)) {
          const availableQuantity = getAvailableQuantity(item);
          Alert.alert(
            "Quantity Limit",
            `Only ${availableQuantity} items available for this product.`,
          );
        } else {
          incrementItemQuantity(id);
        }
      }
    },
    [cartItems, isAtMaxQuantity, getAvailableQuantity, incrementItemQuantity],
  );

  const handleDecrement = useCallback(
    (id: string) => {
      decrementItemQuantity(id);
    },
    [decrementItemQuantity],
  );

  const handleBackPress = useCallback(() => {
    if (isMerchant) {
      router.replace("/(tabs)/dashboard");
    } else {
      router.replace("/(tabs)");
    }
  }, [isMerchant]);

  const handleNotificationPress = useCallback(() => {
    // Handle notification press
    console.log("Notification pressed");
    router.push("/notifications");
  }, []);

  const handleCheckoutPress = useCallback(async () => {
    // Block checkout until the user has a real logged-in session.
    if (isGuest || authIsGuest || !hasRealSession || user?.id === "guest") {
      setShowGuestCheckoutModal(true);
      return;
    }

    try {
      const { default: supabase } = await import("@/constants/supabase");
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setShowGuestCheckoutModal(true);
        return;
      }
    } catch {
      setShowGuestCheckoutModal(true);
      return;
    }

    // Check minimum order requirement
    if (!minimumOrderLoading && minimumOrder) {
      const minimumOrderValue = Number(minimumOrder.value);
      if (subtotal < minimumOrderValue) {
        Alert.alert(
          "Minimum Order Required",
          `Minimum order amount is ${formatCurrency(minimumOrderValue.toFixed(2))}. Please add more items to your cart.`,
          [{ text: "OK" }],
        );
        return;
      }
    }

    router.push("/checkout");
  }, [
    isGuest,
    authIsGuest,
    hasRealSession,
    user?.id,
    minimumOrder,
    minimumOrderLoading,
    subtotal,
  ]);

  const handleInternationalShippingSubmit = async (request: {
    customerName: string;
    email: string;
    phone: string;
    address: string;
    orderValue: number;
    items: string[];
  }) => {
    try {
      // TODO: Implement API call to submit international shipping request
      console.log("International shipping request:", request);

      // For now, just log the request
      // In a real implementation, this would send the request to your backend
      // which would then notify the admin about the international shipping request
    } catch (error) {
      console.error("Failed to submit international shipping request:", error);
      throw error;
    }
  };

  // Memoize order summary calculations to prevent unnecessary recalculations
  const discount = useMemo(() => 10.0, []);
  const finalTotal = useMemo(() => {
    return total + deliveryFee - discount;
  }, [total, deliveryFee, discount]);

  // Memoize cart items rendering props to prevent unnecessary re-renders
  const cartItemsData = useMemo(() => {
    return cartItems.map((item) => ({
      id: item.id,
      productName: item.product.name,
      size: item.selectedSize ? `Size: ${item.selectedSize}` : "",
      price: formatCurrency(
        isCustomer &&
          item.product.admin_price !== null &&
          item.product.admin_price !== undefined
          ? item.product.admin_price
          : item.product.price,
      ),
      quantity: item.quantity,
      imageUri: item.product.image_urls[0] || "https://via.placeholder.com/100",
      maxQuantity:
        item.product.has_variants && item.selectedVariant
          ? item.selectedVariant.quantity
          : item.product.quantity,
      isAtMax:
        item.product.has_variants && item.selectedVariant
          ? item.quantity >= item.selectedVariant.quantity
          : item.quantity >= item.product.quantity,
    }));
  }, [cartItems, isCustomer]);

  // Memoize order summary props - match checkout.tsx display logic
  // Always show actual delivery fee value (no "Price on request")
  const orderSummaryProps = useMemo(
    () => ({
      subtotal: formatCurrency(subtotal.toFixed(2)),
      // Always show actual delivery fee value - match checkout.tsx but without "Price on request"
      deliveryFee: isFreeShipping
        ? "Free shipping"
        : formatCurrency(deliveryFee.toFixed(2)),
      discount: formatCurrency(discount.toFixed(2)),
      // Show total - "TBD" only when requiresAdminApproval
      total: requiresAdminApproval
        ? "TBD"
        : formatCurrency(finalTotal.toFixed(2)),
    }),
    [
      subtotal,
      requiresAdminApproval,
      isFreeShipping,
      deliveryFee,
      discount,
      finalTotal,
    ],
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <CartHeader
            onBackPress={handleBackPress}
            onNotificationPress={handleNotificationPress}
          />

          {/* Cart Items Section */}
          <View style={styles.cartItemsSection}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Cart Items ({cartItems.length})
            </Text>
            <View style={styles.cartItems}>
              {cartItems.length > 0 ? (
                cartItemsData.map((itemData) => (
                  <View key={itemData.id} style={styles.cartItemWrapper}>
                    <CartItem
                      productName={itemData.productName}
                      size={itemData.size}
                      price={itemData.price}
                      quantity={itemData.quantity}
                      image={{ uri: itemData.imageUri }}
                      onIncrement={() => handleIncrement(itemData.id)}
                      onDecrement={() => handleDecrement(itemData.id)}
                      maxQuantity={itemData.maxQuantity}
                      isAtMaxQuantity={itemData.isAtMax}
                    />
                  </View>
                ))
              ) : (
                <View style={styles.emptyCartContainer}>
                  <View style={styles.emptyCartIcon}>
                    <Text style={styles.emptyCartEmoji}>🛒</Text>
                  </View>
                  <Text style={[styles.emptyCartText, { color: colors.text }]}>
                    Your cart is empty
                  </Text>
                  <Text
                    style={[
                      styles.emptyCartSubtext,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Add some products to get started
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Order Summary Section */}
          {cartItems.length > 0 && (
            <View style={styles.summarySection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Order Summary
              </Text>
              <View style={styles.summaryCard}>
                <CartSummary
                  subtotal={orderSummaryProps.subtotal}
                  // Hide delivery fee in cart - only show in checkout
                  discount={orderSummaryProps.discount}
                  total={orderSummaryProps.total}
                />
              </View>

              {/* Delivery Information */}
              {/* {message && (
                <View
                  style={[
                    styles.deliveryInfo,
                    { backgroundColor: colors.background },
                  ]}
                >
                  <View style={styles.deliveryInfoHeader}>
                    <Text style={styles.deliveryIcon}>🚚</Text>
                    <Text
                      style={[
                        styles.deliveryMessage,
                        { color: colors.primary },
                      ]}
                    >
                      {message}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.deliveryDetails,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Distance: {distanceKm}km • Zone: {zone}
                  </Text>
                </View>
              )} */}

              {deliveryError && (
                <View
                  style={[
                    styles.errorContainer,
                    { backgroundColor: colors.background },
                  ]}
                >
                  <Text style={styles.errorIcon}>⚠️</Text>
                  <Text style={[styles.errorText, { color: colors.error }]}>
                    {deliveryError}
                  </Text>
                </View>
              )}

              {/* Minimum Order Information */}
              {!minimumOrderLoading && minimumOrder && (
                <View
                  style={[
                    styles.minimumOrderContainer,
                    {
                      backgroundColor:
                        subtotal >= Number(minimumOrder.value)
                          ? "#E8F5E9"
                          : "#FFF3E0",
                      borderColor:
                        subtotal >= Number(minimumOrder.value)
                          ? "#4CAF50"
                          : "#FF9800",
                    },
                  ]}
                >
                  <View style={styles.minimumOrderHeader}>
                    <Text style={styles.minimumOrderIcon}>
                      {subtotal >= Number(minimumOrder.value) ? "✅" : "📦"}
                    </Text>
                    <Text
                      style={[
                        styles.minimumOrderTitle,
                        {
                          color:
                            subtotal >= Number(minimumOrder.value)
                              ? "#2E7D32"
                              : "#E65100",
                        },
                      ]}
                    >
                      Minimum Order
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.minimumOrderText,
                      { color: colors.darkText },
                    ]}
                  >
                    Required:{" "}
                    {formatCurrency(Number(minimumOrder.value).toFixed(2))}
                  </Text>
                  {subtotal < Number(minimumOrder.value) && (
                    <Text
                      style={[
                        styles.minimumOrderRemaining,
                        { color: "#E65100" },
                      ]}
                    >
                      Add{" "}
                      {formatCurrency(
                        (Number(minimumOrder.value) - subtotal).toFixed(2),
                      )}{" "}
                      more to checkout
                    </Text>
                  )}
                  {subtotal >= Number(minimumOrder.value) && (
                    <Text
                      style={[styles.minimumOrderSuccess, { color: "#2E7D32" }]}
                    >
                      Minimum order requirement met ✓
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Checkout Button */}
          {cartItems.length > 0 && (
            <View style={styles.buttonContainer}>
              <CheckoutButton onPress={handleCheckoutPress} />
            </View>
          )}

          {/* Dev Mode - Center Point Information */}
          {/* {isDevMode && (
            <View style={styles.devModeContainer}>
              <Text style={[styles.devModeTitle, { color: colors.primary }]}>
                🔧 Dev Mode - Center Point Info
              </Text>
              {centerPoint ? (
                <View style={styles.devModeInfo}>
                  <Text style={[styles.devModeLabel, { color: colors.text }]}>
                    📍 Center Point Location (Redux):
                  </Text>
                  <Text
                    style={[
                      styles.devModeValue,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Address: {centerPoint.address}
                  </Text>
                  <Text
                    style={[
                      styles.devModeValue,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Latitude: {centerPoint.latitude}
                  </Text>
                  <Text
                    style={[
                      styles.devModeValue,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Longitude: {centerPoint.longitude}
                  </Text>
                  <Text
                    style={[
                      styles.devModeValue,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Last Updated:{" "}
                    {new Date(centerPoint.updated_at).toLocaleString()}
                  </Text>
                  <Text
                    style={[styles.devModeValue, { color: colors.primary }]}
                  >
                    ✅ Loaded from Redux Persist
                  </Text>
                </View>
              ) : centerPointError ? (
                <Text style={[styles.devModeValue, { color: colors.error }]}>
                  ❌ Error: {centerPointError}
                </Text>
              ) : centerPointLoading ? (
                <Text style={[styles.devModeValue, { color: colors.primary }]}>
                  🔄 Loading center point...
                </Text>
              ) : (
                <Text style={[styles.devModeValue, { color: colors.error }]}>
                  ❌ No center point found
                </Text>
              )}

              <View style={styles.devModeInfo}>
                <Text style={[styles.devModeLabel, { color: colors.text }]}>
                  🚚 Delivery Calculation Info:
                </Text>
                <Text
                  style={[styles.devModeValue, { color: colors.secondaryText }]}
                >
                  Distance: {distanceKm}km
                </Text>
                <Text
                  style={[styles.devModeValue, { color: colors.secondaryText }]}
                >
                  Zone: {zone}
                </Text>
                <Text
                  style={[styles.devModeValue, { color: colors.secondaryText }]}
                >
                  Delivery Fee: {deliveryFee}
                </Text>
                <Text
                  style={[styles.devModeValue, { color: colors.secondaryText }]}
                >
                  Free Shipping: {isFreeShipping ? "Yes" : "No"}
                </Text>
                {message && (
                  <Text
                    style={[styles.devModeValue, { color: colors.primary }]}
                  >
                    Message: {message}
                  </Text>
                )}
              </View>
            </View>
          )} */}
        </View>
      </ScrollView>

      {/* International Shipping Request Modal */}
      {/* <InternationalShippingRequest
        visible={showInternationalModal}
        onClose={() => setShowInternationalModal(false)}
        onSubmit={handleInternationalShippingSubmit}
        orderValue={subtotal}
        cartItems={cartItems}
      /> */}
      <GuestCheckoutModal
        visible={showGuestCheckoutModal}
        onClose={() => setShowGuestCheckoutModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 100, // Space for tab bar
  },

  // Section Styles
  cartItemsSection: {
    marginTop: 24,
  },
  summarySection: {
    marginTop: 32,
  },

  // Section Titles
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: 16,
    letterSpacing: 0.5,
  },

  // Cart Items
  cartItems: {
    gap: 12,
  },
  cartItemWrapper: {
    marginBottom: 4,
  },

  // Summary Card
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 16,
  },

  // Button Container
  buttonContainer: {
    marginTop: 32,
    marginBottom: 20,
  },

  // Empty Cart
  emptyCartContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyCartIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F8F9FA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyCartEmoji: {
    fontSize: 32,
  },
  emptyCartText: {
    fontSize: 20,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 8,
    textAlign: "center",
  },
  emptyCartSubtext: {
    fontSize: 16,
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
    // lineHeight: 24,
  },

  // Delivery Information
  deliveryInfo: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E8F4FD",
  },
  deliveryInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  deliveryIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  deliveryMessage: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins",
    flex: 1,
  },
  deliveryDetails: {
    fontSize: 12,
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 18,
  },

  // Error Container
  errorContainer: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  errorIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
    flex: 1,
  },

  // Minimum Order Container
  minimumOrderContainer: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  minimumOrderHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  minimumOrderIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  minimumOrderTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  minimumOrderText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: 4,
  },
  minimumOrderRemaining: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginTop: 4,
  },
  minimumOrderSuccess: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginTop: 4,
  },

  // Dev Mode Styles
  devModeContainer: {
    marginTop: 32,
    marginBottom: 20,
    padding: 16,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#007AFF",
    borderStyle: "dashed",
  },
  devModeTitle: {
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: 12,
    textAlign: "center",
  },
  devModeInfo: {
    marginBottom: 16,
  },
  devModeLabel: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 8,
  },
  devModeValue: {
    fontSize: 12,
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: 4,
    //  lineHeight: 16,
  },
});
