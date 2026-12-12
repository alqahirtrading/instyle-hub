import { imagePath } from "@/assets/images/imagepath";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import OrderCard, { OrderItem } from "./OrderCard";

// Example usage of OrderCard component
export default function OrderCardExample() {
  const sampleOrders: OrderItem[] = [
    {
      id: "1",
      name: "Premium Quality T-Shirt",
      size: "L",
      price: "AED45.99",
      image: imagePath.product1,
      status: "ongoing",
      orderDate: "2024-01-15",
      estimatedDelivery: "2024-01-22",
    },
    {
      id: "2",
      name: "Red Blazer Jacket",
      size: "M",
      price: "AED120.50",
      image: imagePath.product2,
      status: "complete",
      orderDate: "2024-01-10",
    },
    {
      id: "3",
      name: "Women Sunglasses",
      size: "One Size",
      price: "AED89.99",
      image: imagePath.product3,
      status: "review",
      orderDate: "2024-01-12",
      estimatedDelivery: "2024-01-19",
    },
  ];

  const handleTrackOrder = (orderId: string) => {
    console.log("Track order:", orderId);
  };

  const handleOrderPress = (order: OrderItem) => {
    console.log("Order pressed:", order.name);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>OrderCard Component Examples</Text>

      {/* Basic usage */}
      <Text style={styles.sectionTitle}>Basic Order Card</Text>
      <OrderCard order={sampleOrders[0]} onTrackOrder={handleTrackOrder} />

      {/* Without track button */}
      <Text style={styles.sectionTitle}>Order Card without Track Button</Text>
      <OrderCard order={sampleOrders[1]} onPress={handleOrderPress} />

      {/* With custom styling */}
      <Text style={styles.sectionTitle}>Order Card with Custom Styling</Text>
      <OrderCard
        order={sampleOrders[2]}
        onTrackOrder={handleTrackOrder}
        onPress={handleOrderPress}
        containerStyle={styles.customCard}
        showDivider={false}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: widthToDp(5),
  },
  title: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    marginBottom: heightToDp(3),
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    marginTop: heightToDp(3),
    marginBottom: heightToDp(1),
  },
  customCard: {
    backgroundColor: "#f8f9fa",
    borderRadius: widthToDp(2),
    padding: widthToDp(2),
  },
});
