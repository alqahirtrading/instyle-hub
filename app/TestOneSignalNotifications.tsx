import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Clipboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { ThemedText } from "../components/ThemedText";
import { ThemedView } from "../components/ThemedView";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
// import {
//   OneSignalNotificationPayload,
//   oneSignalNotificationService,
// } from "../src/services/oneSignalNotificationService";
// import { OneSignalSetup } from "../src/services/oneSignalSetup";
import { RootState } from "../src/store/store";

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function TestOneSignalNotifications() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { user } = useSelector((state: RootState) => state.auth);

  const [targetUserId, setTargetUserId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [targetUserTokens, setTargetUserTokens] = useState<any[]>([]);
  const [notificationTitle, setNotificationTitle] = useState(
    "Test OneSignal Notification"
  );
  const [notificationBody, setNotificationBody] = useState(
    "This is a test notification via OneSignal"
  );
  const [orderId, setOrderId] = useState("order-123");
  const [productId, setProductId] = useState("product-456");

  useEffect(() => {
    // Initialize OneSignal
    const initializeOneSignal = async () => {
      // try {
      //   await OneSignalSetup.initialize();
      //   const currentPlayerId = await OneSignalSetup.getPlayerId();
      //   setPlayerId(currentPlayerId);
      //   // Save player ID to database if user is logged in
      //   // if (currentPlayerId && user?.id) {
      //   //   await oneSignalNotificationService.saveDeviceToken(
      //   //     user.id,
      //   //     currentPlayerId
      //   //   );
      //   //   console.log(
      //   //     "OneSignal player ID saved to database for user:",
      //   //     user.id
      //   //   );
      //   // }
      // } catch (error) {
      //   console.error("Error initializing OneSignal:", error);
      // }
    };

    initializeOneSignal();
  }, [user?.id]);

  // Get target user's OneSignal player IDs when targetUserId changes
  useEffect(() => {
    const getTargetUserTokens = async () => {
      if (targetUserId.trim()) {
        // try {
        //   const tokens = await oneSignalNotificationService.getDeviceTokens(
        //     targetUserId
        //   );
        //   setTargetUserTokens(tokens);
        //   console.log("Target user OneSignal player IDs:", tokens);
        // } catch (error) {
        //   console.error("Error getting target user tokens:", error);
        //   setTargetUserTokens([]);
        // }
      } else {
        setTargetUserTokens([]);
      }
    };

    getTargetUserTokens();
  }, [targetUserId]);

  const copyToClipboard = (text: string) => {
    Clipboard.setString(text);
    Alert.alert("Copied!", "Text copied to clipboard");
  };

  const sendTestNotification = async (
    type: "order" | "payment" | "product" | "promotion" | "custom"
  ) => {
    if (!targetUserId.trim()) {
      Alert.alert("Error", "Please enter a target user ID");
      return;
    }

    if (targetUserTokens.length === 0) {
      Alert.alert(
        "Error",
        "No OneSignal player IDs found for this user. Make sure they have logged in and OneSignal is initialized."
      );
      return;
    }

    setIsLoading(true);
    // try {
    //   let payload: OneSignalNotificationPayload;

    //   switch (type) {
    //     case "order":
    //       payload = {
    //         title: "Order Delivered",
    //         body: `Your order ${orderId} has been delivered!`,
    //         data: { orderId, trackingNumber: "TRK123456" },
    //       };
    //       break;
    //     case "payment":
    //       payload = {
    //         title: "Payment Successful",
    //         body: `Payment of $99.99 for order ${orderId} was successful!`,
    //         data: { orderId, amount: 99.99 },
    //       };
    //       break;
    //     case "product":
    //       payload = {
    //         title: "Price Drop Alert",
    //         body: `Price dropped from $99.99 to $79.99 for product ${productId}`,
    //         data: { productId, oldPrice: 99.99, newPrice: 79.99 },
    //       };
    //       break;
    //     case "promotion":
    //       payload = {
    //         title: "Special Offer!",
    //         body: "Get 20% off on all items this weekend!",
    //         data: { discountCode: "WEEKEND20", validUntil: "2024-01-31" },
    //       };
    //       break;
    //     case "custom":
    //       payload = {
    //         title: notificationTitle,
    //         body: notificationBody,
    //         data: { test: true, timestamp: new Date().toISOString() },
    //       };
    //       break;
    //     default:
    //       throw new Error("Invalid notification type");
    //   }

    //   // Send notification using OneSignal service
    //   await oneSignalNotificationService.sendPushNotification(
    //     targetUserId,
    //     payload
    //   );

    //   Alert.alert(
    //     "Success",
    //     `${
    //       type.charAt(0).toUpperCase() + type.slice(1)
    //     } notification sent via OneSignal to ${
    //       targetUserTokens.length
    //     } device(s)!`
    //   );
    // } catch (error) {
    //   console.error("Error sending OneSignal notification:", error);
    //   Alert.alert("Error", `Failed to send ${type} notification via OneSignal`);
    // } finally {
    //   setIsLoading(false);
    // }
  };

  const sendToCurrentUser = async () => {
    if (!user?.id) {
      Alert.alert("Error", "No current user logged in");
      return;
    }

    setTargetUserId(user.id);
    await sendTestNotification("custom");
  };

  // Test local notification
  const sendLocalNotification = async () => {
    setIsLoading(true);
    try {
      // Request permission first
      const { status } = await Notifications.requestPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please enable notifications in your device settings"
        );
        return;
      }

      // Schedule a local notification
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "🔔 Local Notification",
          body: "This is a real local notification! It will appear in 3 seconds.",
          data: {
            type: "local",
            timestamp: new Date().toISOString(),
            test: true,
          },
        },
        trigger: {
          seconds: 3, // Show after 3 seconds
        },
      });

      Alert.alert(
        "Local Notification Scheduled",
        "A local notification will appear in 3 seconds!"
      );
    } catch (error) {
      console.error("Error scheduling local notification:", error);
      Alert.alert("Error", "Failed to schedule local notification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <ThemedText style={[styles.headerTitle, { color: colors.text }]}>
          Test OneSignal Notifications
        </ThemedText>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Device Information Section */}
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            OneSignal Information
          </ThemedText>

          <View style={styles.tokenContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              OneSignal Player ID (Copy this to test on another device):
            </ThemedText>
            <View
              style={[
                styles.tokenBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                },
              ]}
            >
              <Text
                style={[styles.tokenText, { color: colors.text }]}
                numberOfLines={3}
              >
                {playerId || "Loading..."}
              </Text>
              {playerId && (
                <TouchableOpacity
                  style={[styles.copyButton, { backgroundColor: colors.tint }]}
                  onPress={() => copyToClipboard(playerId)}
                >
                  <Ionicons name="copy" size={16} color="white" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.userInfo}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Current User ID:
            </ThemedText>
            <View
              style={[
                styles.tokenBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                },
              ]}
            >
              <Text style={[styles.tokenText, { color: colors.text }]}>
                {user?.id || "Not logged in"}
              </Text>
              {user?.id && (
                <TouchableOpacity
                  style={[styles.copyButton, { backgroundColor: colors.tint }]}
                  onPress={() => copyToClipboard(user.id)}
                >
                  <Ionicons name="copy" size={16} color="white" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ThemedView>

        {/* Target User Input */}
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Target User
          </ThemedText>

          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              User ID to send notification to:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={targetUserId}
              onChangeText={setTargetUserId}
              placeholder="Enter user ID"
              placeholderTextColor={colors.text + "60"}
            />
          </View>

          {/* Show target user's OneSignal player IDs */}
          {targetUserTokens.length > 0 && (
            <View style={styles.targetUserTokens}>
              <ThemedText style={[styles.label, { color: colors.text }]}>
                Target User OneSignal Player IDs ({targetUserTokens.length}):
              </ThemedText>
              {targetUserTokens.map((tokenData, index) => (
                <View key={tokenData.id} style={styles.tokenItem}>
                  <Text style={[styles.tokenText, { color: colors.text }]}>
                    {tokenData.platform} - {tokenData.token.substring(0, 20)}...
                  </Text>
                </View>
              ))}
            </View>
          )}

          {targetUserId && targetUserTokens.length === 0 && (
            <ThemedText style={[styles.warningText, { color: "#F59E0B" }]}>
              ⚠️ No OneSignal player IDs found for this user. Make sure they
              have logged in and OneSignal is initialized.
            </ThemedText>
          )}

          <TouchableOpacity
            style={[styles.quickButton, { backgroundColor: colors.tint }]}
            onPress={sendToCurrentUser}
            disabled={!user?.id}
          >
            <Ionicons name="person" size={16} color="white" />
            <Text style={styles.quickButtonText}>Send to Current User</Text>
          </TouchableOpacity>
        </ThemedView>

        {/* Custom Notification */}
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Custom OneSignal Notification
          </ThemedText>

          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Title:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={notificationTitle}
              onChangeText={setNotificationTitle}
              placeholder="Notification title"
              placeholderTextColor={colors.text + "60"}
            />
          </View>

          <View style={styles.inputContainer}>
            <ThemedText style={[styles.label, { color: colors.text }]}>
              Body:
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.text + "20",
                  color: colors.text,
                },
              ]}
              value={notificationBody}
              onChangeText={setNotificationBody}
              placeholder="Notification body"
              placeholderTextColor={colors.text + "60"}
              multiline
              numberOfLines={3}
            />
          </View>

          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: colors.tint }]}
            onPress={() => sendTestNotification("custom")}
            disabled={isLoading}
          >
            <Ionicons name="send" size={16} color="white" />
            <Text style={styles.testButtonText}>
              Send Custom OneSignal Notification
            </Text>
          </TouchableOpacity>
        </ThemedView>

        {/* Predefined Notifications */}
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Predefined OneSignal Notifications
          </ThemedText>

          <View style={styles.buttonGrid}>
            <TouchableOpacity
              style={[
                styles.notificationButton,
                { backgroundColor: "#3B82F6" },
              ]}
              onPress={() => sendTestNotification("order")}
              disabled={isLoading}
            >
              <Ionicons name="bag" size={20} color="white" />
              <Text style={styles.notificationButtonText}>Order Delivered</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.notificationButton,
                { backgroundColor: "#10B981" },
              ]}
              onPress={() => sendTestNotification("payment")}
              disabled={isLoading}
            >
              <Ionicons name="checkmark-circle" size={20} color="white" />
              <Text style={styles.notificationButtonText}>Payment Success</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.notificationButton,
                { backgroundColor: "#F59E0B" },
              ]}
              onPress={() => sendTestNotification("product")}
              disabled={isLoading}
            >
              <Ionicons name="trending-down" size={20} color="white" />
              <Text style={styles.notificationButtonText}>Price Drop</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.notificationButton,
                { backgroundColor: "#8B5CF6" },
              ]}
              onPress={() => sendTestNotification("promotion")}
              disabled={isLoading}
            >
              <Ionicons name="gift" size={20} color="white" />
              <Text style={styles.notificationButtonText}>Promotion</Text>
            </TouchableOpacity>
          </View>
        </ThemedView>

        {/* Local Notification */}
        <ThemedView
          style={[styles.section, { backgroundColor: colors.background }]}
        >
          <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
            Local Notification
          </ThemedText>

          <ThemedText
            style={[styles.description, { color: colors.text + "80" }]}
          >
            Test real local notification functionality (will appear in 3
            seconds)
          </ThemedText>

          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: "#6B7280" }]}
            onPress={sendLocalNotification}
            disabled={isLoading}
          >
            <Ionicons name="time" size={16} color="white" />
            <Text style={styles.testButtonText}>Test Local Notification</Text>
          </TouchableOpacity>
        </ThemedView>

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ThemedText style={[styles.loadingText, { color: colors.text }]}>
              Sending OneSignal notification...
            </ThemedText>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 16,
  },
  tokenContainer: {
    marginBottom: 16,
  },
  userInfo: {
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 8,
  },
  tokenBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  tokenText: {
    flex: 1,
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  copyButton: {
    padding: 8,
    borderRadius: 6,
    marginLeft: 8,
  },
  inputContainer: {
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: "top",
  },
  quickButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  quickButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  testButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  testButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  buttonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  notificationButton: {
    flex: 1,
    minWidth: "45%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 8,
  },
  notificationButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    marginBottom: 16,
    // lineHeight: 20,
  },
  loadingContainer: {
    alignItems: "center",
    padding: 20,
  },
  loadingText: {
    fontSize: 16,
    fontStyle: "italic",
  },
  targetUserTokens: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 8,
  },
  tokenItem: {
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    fontStyle: "italic",
    marginTop: 8,
  },
});
