import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NotificationList } from "../components/NotificationList";
import { ThemedText } from "../components/ThemedText";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import { useNotifications } from "../hooks/useNotifications";
import { useUserProfile } from "../hooks/useUserProfile";

export default function NotificationScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const { user, userProfile, isGuest, hasRealSession } = useUserProfile();
  const isMerchant = Boolean(
    hasRealSession &&
      !isGuest &&
      user?.id &&
      user.id !== "guest" &&
      userProfile?.user_type === "merchant",
  );

  const {
    notifications,
    unreadCount,
    markAllAsRead,
    deleteAllNotifications,
    fetchNotifications,
  } = useNotifications(user?.id);

  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleNotificationPress = (notification: any) => {
    // Merchants go to merchant orders; customers/guests stay on customer flows.
    if (isMerchant) {
      router.push("/(tabs)/myMerchantOrder");
      return;
    }
    if (notification?.data?.orderId) {
      router.push("/myOrders");
      return;
    }
    router.back();
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      // Small delay to ensure database is updated
      await new Promise((resolve) => setTimeout(resolve, 100));
      // Refresh notifications to ensure UI is updated
      await fetchNotifications();
      // Trigger refresh in NotificationList component
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error);
      Alert.alert("Error", "Failed to mark all notifications as read");
    }
  };

  const handleClearAll = async () => {
    Alert.alert(
      "Clear All Notifications",
      "Are you sure you want to delete all notifications?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: async () => {
            setIsDeletingAll(true);
            try {
              // Use bulk delete for better performance
              await deleteAllNotifications();
              // Small delay to ensure database is updated
              await new Promise((resolve) => setTimeout(resolve, 100));
              // Refresh notifications to ensure UI is updated
              await fetchNotifications();
              // Trigger refresh in NotificationList component
              setRefreshKey((prev) => prev + 1);
            } catch (error) {
              console.error("Failed to clear notifications:", error);
              Alert.alert(
                "Error",
                "Failed to clear notifications. Please try again.",
              );
            } finally {
              setIsDeletingAll(false);
            }
          },
        },
      ],
    );
  };

  if (!user?.id) {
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
            Notifications
          </ThemedText>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.centerContainer}>
          <ThemedText style={[styles.errorText, { color: colors.text }]}>
            Please log in to view notifications
          </ThemedText>
        </View>
      </SafeAreaView>
    );
  }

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
          Notifications
        </ThemedText>
        <View style={styles.headerActions}>
          {/* <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push("/TestNotifications")}
          >
            <Ionicons name="flask" size={20} color={colors.text} />
          </TouchableOpacity> */}
          {unreadCount > 0 && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleMarkAllAsRead}
            >
              <Ionicons name="checkmark-done" size={20} color={colors.text} />
            </TouchableOpacity>
          )}
          {notifications.length > 0 && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleClearAll}
              disabled={isDeletingAll}
            >
              {isDeletingAll ? (
                <ActivityIndicator size="small" color={colors.text} />
              ) : (
                <Ionicons name="trash-outline" size={20} color={colors.text} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.content}>
        <NotificationList
          key={refreshKey}
          userId={user.id}
          onNotificationPress={handleNotificationPress}
        />
      </View>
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
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 8,
  },
  placeholder: {
    width: 40, // Same width as back button for centering
  },
  content: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
  },
});
