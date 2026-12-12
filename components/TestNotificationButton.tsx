import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ThemedText } from "./ThemedText";
import { ThemedView } from "./ThemedView";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import {
  sendTestNotificationToAdmin,
  SendTestNotificationError,
} from "../src/services/testNotificationService";

export interface TestNotificationButtonProps {
  /**
   * The admin user's Supabase Auth UUID (external user ID in OneSignal)
   * This is the UUID of the admin user who should receive the test notification
   */
  adminUserId: string;

  /**
   * Optional callback when notification is sent successfully
   */
  onSuccess?: (response: { recipients: number; tokensCount: number }) => void;

  /**
   * Optional callback when notification fails
   */
  onError?: (error: SendTestNotificationError) => void;

  /**
   * Optional custom notification title
   * @default "Test Notification from Mobile App"
   */
  notificationTitle?: string;

  /**
   * Optional custom notification body
   * @default "This is a test notification sent from the React Native app"
   */
  notificationBody?: string;

  /**
   * Optional additional data to include in the notification
   */
  notificationData?: Record<string, any>;
}

/**
 * A reusable button component that sends test notifications to admin users
 * via the Supabase Edge Function. Handles loading states, errors, and user feedback.
 */
export default function TestNotificationButton({
  adminUserId,
  onSuccess,
  onError,
  notificationTitle = "Test Notification from Mobile App",
  notificationBody = "This is a test notification sent from the React Native app",
  notificationData,
}: TestNotificationButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handlePress = async () => {
    console.log("[TestNotificationButton] Button pressed");
    console.log("[TestNotificationButton] Admin User ID:", adminUserId);
    
    if (!adminUserId || !adminUserId.trim() || adminUserId === "YOUR_ADMIN_USER_UUID_HERE") {
      Alert.alert(
        "Error", 
        "Please set a valid admin user ID. Replace 'YOUR_ADMIN_USER_UUID_HERE' with the actual admin UUID."
      );
      console.log("[TestNotificationButton] Invalid admin user ID");
      return;
    }

    setIsLoading(true);
    console.log("[TestNotificationButton] Starting notification send...");

    try {
      const response = await sendTestNotificationToAdmin({
        externalUserId: adminUserId.trim(),
        notification: {
          title: notificationTitle,
          body: notificationBody,
          data: notificationData,
        },
      });

      console.log("[TestNotificationButton] Notification sent successfully:", response);

      // Show success alert
      Alert.alert(
        "Success",
        `Notification sent successfully! Recipients: ${response.recipients || 0}, Tokens: ${response.tokensCount || 0}`,
        [{ text: "OK" }]
      );

      // Call success callback if provided
      if (onSuccess && response.recipients !== undefined && response.tokensCount !== undefined) {
        onSuccess({
          recipients: response.recipients,
          tokensCount: response.tokensCount,
        });
      }
    } catch (error) {
      const notificationError = error as SendTestNotificationError;
      console.error("[TestNotificationButton] Error sending notification:", notificationError);

      // Show error alert with user-friendly message
      Alert.alert("Error", notificationError.message, [{ text: "OK" }]);

      // Call error callback if provided
      if (onError) {
        onError(notificationError);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isDisabled = isLoading || !adminUserId || !adminUserId.trim() || adminUserId === "YOUR_ADMIN_USER_UUID_HERE";
  
  return (
    <ThemedView style={styles.container}>
      {isDisabled && adminUserId === "YOUR_ADMIN_USER_UUID_HERE" && (
        <ThemedText style={[styles.warningText, { color: colors.text + "80" }]}>
          ⚠️ Please set a valid admin UUID above
        </ThemedText>
      )}
      <TouchableOpacity
        style={[
          styles.button,
          {
            backgroundColor: isDisabled ? colors.text + "40" : (colors.tint || colors.primary),
            opacity: isLoading ? 0.6 : (isDisabled ? 0.5 : 1),
          },
        ]}
        onPress={handlePress}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="white" />
            <ThemedText style={[styles.buttonText, { color: "white" }]}>
              Sending...
            </ThemedText>
          </View>
        ) : (
          <View style={styles.buttonContent}>
            <Ionicons name="notifications-outline" size={20} color="white" />
            <ThemedText style={[styles.buttonText, { color: "white" }]}>
              Send Test Notification
            </ThemedText>
          </View>
        )}
      </TouchableOpacity>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    minHeight: 44,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  warningText: {
    fontSize: 12,
    marginBottom: 8,
    fontStyle: "italic",
  },
});
