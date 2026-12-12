import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export interface OrderItem {
  id: string;
  name: string;
  size: string;
  price: string;
  image: any;
  status?: "ongoing" | "complete" | "review";
  orderDate?: string;
  estimatedDelivery?: string;
}

interface OrderCardProps {
  order: OrderItem;
  onTrackOrder?: (orderId: string) => void;
  onPress?: (order: OrderItem) => void;
  showDivider?: boolean;
  containerStyle?: any;
  isComplete?: boolean;
  isReview?: boolean;
  isOngoing?: boolean;
}

export default function OrderCard({
  order,
  onTrackOrder,
  onPress,
  showDivider = true,
  containerStyle,
  isComplete,
  isReview,
  isOngoing,
}: OrderCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleTrackOrder = () => {
    if (onTrackOrder) {
      onTrackOrder(order.id);
    } else {
      // Default navigation to track order screen
      router.push("/trackMyOrder");
    }
  };

  const handlePress = () => {
    if (onPress) {
      onPress(order);
    }
  };

  return (
    <View style={[styles.orderCard, containerStyle]}>
      <TouchableOpacity
        style={styles.cardContent}
        onPress={handlePress}
        activeOpacity={onPress ? 0.7 : 1}
      >
        <Image source={order.image} style={styles.productImage} />
        <View style={styles.orderDetails}>
          <View style={styles.orderInfo}>
            <Text style={[styles.productName, { color: colors.darkText }]}>
              {order.name}
            </Text>
            <Text style={[styles.productSize, { color: colors.secondaryText }]}>
              Size : {order.size}
            </Text>
            <Text style={[styles.productPrice, { color: colors.darkText }]}>
              {order.price}
            </Text>
            {order.orderDate && (
              <Text style={[styles.orderDate, { color: colors.secondaryText }]}>
                Ordered: {order.orderDate}
              </Text>
            )}
            {order.estimatedDelivery && (
              <Text
                style={[styles.deliveryDate, { color: colors.secondaryText }]}
              >
                Est. Delivery: {order.estimatedDelivery}
              </Text>
            )}
          </View>
          {onTrackOrder && (
            <TouchableOpacity
              style={[styles.trackButton]}
              onPress={handleTrackOrder}
            >
              <Text style={[styles.trackButtonText, { color: colors.primary }]}>
                {isComplete
                  ? "View Order"
                  : isReview
                  ? "View Review"
                  : "Track Order"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
      {showDivider && (
        <View
          style={[styles.divider, { backgroundColor: colors.dividerColor }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  orderCard: {
    marginHorizontal: widthToDp(5),
    marginBottom: heightToDp(2),
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: heightToDp(2),
  },
  productImage: {
    width: widthToDp(20),
    height: widthToDp(20),
    borderRadius: widthToDp(2),
    marginRight: widthToDp(4),
  },
  orderDetails: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderInfo: {
    flex: 1,
  },
  productName: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  productSize: {
    fontSize: widthToDp(4),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  productPrice: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  orderDate: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.3),
  },
  deliveryDate: {
    fontSize: widthToDp(3.2),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  trackButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1.5),
    borderRadius: widthToDp(2),
    alignSelf: "flex-start",
  },
  trackButtonText: {
    fontSize: widthToDp(3),
    fontWeight: "600",
    fontFamily: "Poppins",
    color: Colors.light.primary,
  },
  divider: {
    height: 1,
    marginTop: heightToDp(2),
  },
});
