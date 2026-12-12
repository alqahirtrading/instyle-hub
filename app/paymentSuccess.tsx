import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { formatCurrency } from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useNormalDeliveryTime } from "@/hooks/useNormalDeliveryTime";
import { useUrgentDeliveryTime } from "@/hooks/useUrgentDeliveryTime";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface PaymentSuccessScreenProps {
  navigation: any;
}

export default function PaymentSuccessScreen({
  navigation,
}: PaymentSuccessScreenProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const params = useLocalSearchParams();

  const paymentMethod = params.paymentMethod as string;
  const orderNumber = params.orderNumber as string;
  const orderId = params.orderId as string;
  const deliveryStatus = params.deliveryStatus as string;
  const totalAmount = params.totalAmount
    ? parseFloat(
        Array.isArray(params.totalAmount)
          ? params.totalAmount[0]
          : (params.totalAmount as string)
      )
    : null;
  const isUrgentDelivery =
    (Array.isArray(params.isUrgentDelivery)
      ? params.isUrgentDelivery[0] === "true"
      : (params.isUrgentDelivery as string) === "true") || false;
  const urgentDeliveryTimeLabel = Array.isArray(params.urgentDeliveryTimeLabel)
    ? params.urgentDeliveryTimeLabel[0]
    : (params.urgentDeliveryTimeLabel as string);

  const isCashOnDelivery = paymentMethod === "cash_on_delivery";
  const isDeliveryAssignmentPending = deliveryStatus === "assignment_pending";

  // Fetch delivery times from database
  const { normalDeliveryTime, isLoading: normalDeliveryLoading } =
    useNormalDeliveryTime();
  const { urgentDeliveryTime, isLoading: urgentDeliveryLoading } =
    useUrgentDeliveryTime();

  // Handle back button press - navigate to home screen
  useEffect(() => {
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      router.replace("/(tabs)");
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleContinueShopping = () => {
    router.push("/(tabs)");
  };

  const handleViewOrders = () => {
    router.push("/myOrders");
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView>
        <View style={styles.content}>
          {/* Success Icon */}
          <View
            style={[styles.successIcon, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.checkmark, { color: colors.buttonText }]}>
              ✓
            </Text>
          </View>

          {/* Success Message */}
          <Text style={[styles.successTitle, { color: colors.text }]}>
            {isCashOnDelivery
              ? "Order Placed Successfully!"
              : "Payment Successful!"}
          </Text>
          <Text
            style={[styles.successMessage, { color: colors.secondaryText }]}
          >
            {isCashOnDelivery
              ? "Your order has been placed successfully. We will dispatch it shortly and you can pay when you receive it."
              : "Your order has been placed successfully. You will receive a confirmation email shortly."}
          </Text>

          {/* Delivery Person Assignment Status */}
          {isDeliveryAssignmentPending && (
            <View
              style={[
                styles.deliveryStatusCard,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.lightGray,
                },
              ]}
            >
              <Text
                style={[styles.deliveryStatusTitle, { color: colors.text }]}
              >
                Delivery Person Assignment
              </Text>
              <Text
                style={[
                  styles.deliveryStatusMessage,
                  { color: colors.secondaryText },
                ]}
              >
                Our admin team is currently assigning a delivery person to your
                order. You will receive a notification with the delivery
                person's contact details once assigned.
              </Text>
              <View style={styles.deliveryStatusSteps}>
                <View style={styles.deliveryStatusStep}>
                  <View
                    style={[
                      styles.statusStepNumber,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    <Text style={styles.statusStepNumberText}>✓</Text>
                  </View>
                  <Text style={[styles.statusStepText, { color: colors.text }]}>
                    Order placed and confirmed
                  </Text>
                </View>
                <View style={styles.deliveryStatusStep}>
                  <View
                    style={[
                      styles.statusStepNumber,
                      { backgroundColor: colors.lightGray },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusStepNumberText,
                        { color: colors.text },
                      ]}
                    >
                      ⏳
                    </Text>
                  </View>
                  <Text style={[styles.statusStepText, { color: colors.text }]}>
                    Delivery person assignment in progress
                  </Text>
                </View>
                <View style={styles.deliveryStatusStep}>
                  <View
                    style={[
                      styles.statusStepNumber,
                      { backgroundColor: colors.lightGray },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusStepNumberText,
                        { color: colors.text },
                      ]}
                    >
                      📞
                    </Text>
                  </View>
                  <Text style={[styles.statusStepText, { color: colors.text }]}>
                    Delivery person assigned with contact details
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Order Details */}
          <View
            style={[
              styles.orderCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.lightGray,
              },
            ]}
          >
            <Text style={[styles.orderTitle, { color: colors.text }]}>
              Order Details
            </Text>
            <View style={styles.orderInfo}>
              <View style={styles.orderRow}>
                <Text
                  style={[styles.orderLabel, { color: colors.secondaryText }]}
                >
                  Order ID:
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.orderValue, { color: colors.text }]}
                >
                  {orderId || orderNumber || "N/A"}
                </Text>
              </View>
              <View style={styles.orderRow}>
                <Text
                  style={[styles.orderLabel, { color: colors.secondaryText }]}
                >
                  Total Amount:
                </Text>
                <Text style={[styles.orderValue, { color: colors.text }]}>
                  {totalAmount
                    ? formatCurrency(totalAmount)
                    : formatCurrency(0)}
                </Text>
              </View>
              <View style={styles.orderRow}>
                <Text
                  style={[styles.orderLabel, { color: colors.secondaryText }]}
                >
                  Estimated Delivery:
                </Text>
                <Text style={[styles.orderValue, { color: colors.text }]}>
                  {isUrgentDelivery
                    ? urgentDeliveryTime?.delivery_time_label ||
                      urgentDeliveryTimeLabel ||
                      (urgentDeliveryLoading ? "Loading..." : "5-8 business days")
                    : normalDeliveryTime?.value ||
                      (normalDeliveryLoading ? "Loading..." : "5-8 business days")}
                </Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <CustomButton
              title="Continue Shopping"
              variant="primary"
              size="small"
              containerStyle={styles.primaryButton}
              onPress={handleContinueShopping}
            />

            <CustomButton
              title="View Orders"
              variant="outline"
              size="small"
              containerStyle={styles.secondaryButton}
              textStyle={{ color: colors.primary }}
              onPress={handleViewOrders}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: widthToDp(5),
  },
  successIcon: {
    width: widthToDp(20),
    height: widthToDp(20),
    borderRadius: widthToDp(10),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: heightToDp(4),
  },
  checkmark: {
    fontSize: widthToDp(8),
    fontWeight: "bold",
  },
  successTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(2),
  },
  successMessage: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    textAlign: "center",
    // lineHeight: widthToDp(5),
    marginBottom: heightToDp(6),
    paddingHorizontal: widthToDp(4),
  },
  orderCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginBottom: heightToDp(6),
  },
  orderTitle: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(3),
  },
  orderInfo: {
    gap: heightToDp(2),
  },
  orderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderLabel: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  orderValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  deliveryStatusCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginBottom: heightToDp(4),
  },
  deliveryStatusTitle: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  deliveryStatusMessage: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    // lineHeight: widthToDp(5),
    marginBottom: heightToDp(3),
  },
  deliveryStatusSteps: {
    gap: heightToDp(2),
  },
  deliveryStatusStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(3),
  },
  statusStepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statusStepNumberText: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  statusStepText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    flex: 1,
  },
  buttonContainer: {
    width: "100%",
    gap: heightToDp(3),
  },
  primaryButton: {
    // paddingVertical: heightToDp(3.5),
    borderRadius: 8,
    alignItems: "center",
  },
  primaryButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  secondaryButton: {
    // paddingVertical: heightToDp(3.5),
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
