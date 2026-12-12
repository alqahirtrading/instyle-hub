import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { orderNotificationService } from "../src/services/orderNotificationService";
import { RootState } from "../src/store";

export default function TestOrderNotifications() {
  const colorScheme = useColorScheme();
  const { user } = useSelector((state: RootState) => state.auth);
  const [loading, setLoading] = useState(false);

  const testMerchantNotification = async () => {
    if (!user?.id) {
      Alert.alert("Error", "User not logged in");
      return;
    }

    setLoading(true);
    try {
      await orderNotificationService.notifyMerchantNewOrder(user.id, {
        orderId: "test-order-123",
        orderNumber: "ORD-2024-001",
        totalAmount: 150.0,
        customerId: user.id,
        merchantId: user.id,
      });
      Alert.alert("Success", "Merchant notification sent!");
    } catch (error) {
      console.error("Error sending merchant notification:", error);
      Alert.alert("Error", "Failed to send merchant notification");
    } finally {
      setLoading(false);
    }
  };

  const testCustomerNotification = async () => {
    if (!user?.id) {
      Alert.alert("Error", "User not logged in");
      return;
    }

    setLoading(true);
    try {
      await orderNotificationService.notifyCustomerOrderStatus(user.id, {
        orderId: "test-order-123",
        orderNumber: "ORD-2024-001",
        status: "in_transit",
        oldStatus: "packing",
        customerId: user.id,
      });
      Alert.alert("Success", "Customer notification sent!");
    } catch (error) {
      console.error("Error sending customer notification:", error);
      Alert.alert("Error", "Failed to send customer notification");
    } finally {
      setLoading(false);
    }
  };

  const testMultipleNotifications = async () => {
    if (!user?.id) {
      Alert.alert("Error", "User not logged in");
      return;
    }

    setLoading(true);
    try {
      await orderNotificationService.notifyMultipleUsers(
        [user.id],
        "Test Notification",
        "This is a test notification for multiple users",
        { test: true }
      );
      Alert.alert("Success", "Multiple user notifications sent!");
    } catch (error) {
      console.error("Error sending multiple notifications:", error);
      Alert.alert("Error", "Failed to send multiple notifications");
    } finally {
      setLoading(false);
    }
  };

  const getUnreadCount = async () => {
    if (!user?.id) {
      Alert.alert("Error", "User not logged in");
      return;
    }

    try {
      const count = await orderNotificationService.getUnreadCount(user.id);
      Alert.alert("Unread Count", `You have ${count} unread notifications`);
    } catch (error) {
      console.error("Error getting unread count:", error);
      Alert.alert("Error", "Failed to get unread count");
    }
  };

  const getUserNotifications = async () => {
    if (!user?.id) {
      Alert.alert("Error", "User not logged in");
      return;
    }

    try {
      const notifications = await orderNotificationService.getUserNotifications(
        user.id,
        10
      );
      console.log("User notifications:", notifications);
      Alert.alert(
        "Notifications",
        `Found ${notifications.length} notifications. Check console for details.`
      );
    } catch (error) {
      console.error("Error getting user notifications:", error);
      Alert.alert("Error", "Failed to get user notifications");
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text
          style={[styles.title, { color: Colors[colorScheme ?? "light"].text }]}
        >
          Test Order Notifications
        </Text>

        <Text
          style={[
            styles.description,
            { color: Colors[colorScheme ?? "light"].text },
          ]}
        >
          Test the notification system for orders
        </Text>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: Colors[colorScheme ?? "light"].tint },
            ]}
            onPress={testMerchantNotification}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Test Merchant Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: Colors[colorScheme ?? "light"].tint },
            ]}
            onPress={testCustomerNotification}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Test Customer Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: Colors[colorScheme ?? "light"].tint },
            ]}
            onPress={testMultipleNotifications}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Test Multiple Notifications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: Colors[colorScheme ?? "light"].tint },
            ]}
            onPress={getUnreadCount}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Get Unread Count</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: Colors[colorScheme ?? "light"].tint },
            ]}
            onPress={getUserNotifications}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Get User Notifications</Text>
          </TouchableOpacity>
        </View>

        {loading && (
          <Text
            style={[
              styles.loadingText,
              { color: Colors[colorScheme ?? "light"].text },
            ]}
          >
            Loading...
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
    textAlign: "center",
  },
  description: {
    fontSize: 16,
    marginBottom: 30,
    textAlign: "center",
    opacity: 0.7,
  },
  buttonContainer: {
    gap: 15,
  },
  button: {
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  loadingText: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 16,
  },
});
