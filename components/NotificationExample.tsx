import React, { useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import { pushNotificationService } from "../src/services/pushNotificationService";
import { NotificationType } from "../src/types/notifications";
import { NotificationUtils } from "../src/utils/notificationUtils";

interface NotificationExampleProps {
  userId: string;
}

export const NotificationExample: React.FC<NotificationExampleProps> = ({
  userId,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [isLoading, setIsLoading] = useState(false);

  const handleTestOrderNotification = async () => {
    setIsLoading(true);
    try {
      await NotificationUtils.createOrderNotificationWithPush(
        userId,
        "order-123",
        NotificationType.ORDER_DELIVERED,
        { trackingNumber: "TRK123456" }
      );
      Alert.alert("Success", "Order notification sent!");
    } catch (error) {
      Alert.alert("Error", "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestPaymentNotification = async () => {
    setIsLoading(true);
    try {
      await NotificationUtils.createPaymentNotificationWithPush(
        userId,
        "order-123",
        NotificationType.PAYMENT_SUCCESS,
        99.99
      );
      Alert.alert("Success", "Payment notification sent!");
    } catch (error) {
      Alert.alert("Error", "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestProductNotification = async () => {
    setIsLoading(true);
    try {
      await NotificationUtils.createProductNotification(
        userId,
        "product-456",
        NotificationType.PRICE_DROP,
        { oldPrice: 99.99, newPrice: 79.99 }
      );
      Alert.alert("Success", "Product notification sent!");
    } catch (error) {
      Alert.alert("Error", "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestPromotionNotification = async () => {
    setIsLoading(true);
    try {
      await NotificationUtils.createPromotionNotification(
        userId,
        "Special Offer!",
        "Get 20% off on all items this weekend!",
        { discountCode: "WEEKEND20", validUntil: "2024-01-31" }
      );
      Alert.alert("Success", "Promotion notification sent!");
    } catch (error) {
      Alert.alert("Error", "Failed to send notification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestLocalNotification = async () => {
    setIsLoading(true);
    try {
      await pushNotificationService.scheduleLocalNotification(
        {
          title: "Local Test Notification",
          body: "This is a local notification scheduled for 5 seconds from now",
          data: { test: true },
        },
        {
          seconds: 5,
        } as any
      );
      Alert.alert("Success", "Local notification scheduled!");
    } catch (error) {
      Alert.alert("Error", "Failed to schedule notification");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestMultipleUsers = async () => {
    setIsLoading(true);
    try {
      await NotificationUtils.sendPushNotificationToUsers(
        [userId], // In real app, this would be multiple user IDs
        "Broadcast Message",
        "This is a message sent to multiple users",
        { broadcast: true }
      );
      Alert.alert("Success", "Broadcast notification sent!");
    } catch (error) {
      Alert.alert("Error", "Failed to send broadcast notification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Push Notification Tests
      </Text>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestOrderNotification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Order Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestPaymentNotification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Payment Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestProductNotification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Product Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestPromotionNotification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Promotion Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestLocalNotification}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Local Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={handleTestMultipleUsers}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>Test Broadcast Notification</Text>
      </TouchableOpacity>

      {isLoading && (
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Sending notification...
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 30,
  },
  button: {
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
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
    fontStyle: "italic",
  },
});
