import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import { useNotifications } from "../hooks/useNotifications";
import { Notification } from "../src/types/notifications";
import { NotificationItem } from "./NotificationItem";
import { ThemedText } from "./ThemedText";
import { ThemedView } from "./ThemedView";

interface NotificationListProps {
  userId: string;
  onNotificationPress?: (notification: Notification) => void;
  showEmptyState?: boolean;
  limit?: number;
}

const EmptyState = () => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <View style={styles.emptyContainer}>
      <Ionicons
        name="notifications-outline"
        size={64}
        color={colors.text + "40"}
      />
      <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>
        No notifications yet
      </ThemedText>
      <ThemedText style={[styles.emptyMessage, { color: colors.text + "80" }]}>
        You'll see order updates, promotions, and other important updates here
      </ThemedText>
    </View>
  );
};

const ErrorState = ({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <View style={styles.errorContainer}>
      <Ionicons
        name="alert-circle-outline"
        size={48}
        color={colors.text + "60"}
      />
      <ThemedText style={[styles.errorTitle, { color: colors.text }]}>
        Failed to load notifications
      </ThemedText>
      <ThemedText style={[styles.errorMessage, { color: colors.text + "80" }]}>
        {error}
      </ThemedText>
    </View>
  );
};

export const NotificationList: React.FC<NotificationListProps> = ({
  userId,
  onNotificationPress,
  showEmptyState = true,
  limit = 50,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    fetchNotifications,
    markAsRead,
    deleteNotification,
  } = useNotifications(userId);

  // Fetch notifications on mount
  useEffect(() => {
    fetchNotifications();
  }, [userId, fetchNotifications]);

  const handleNotificationPress = (notification: Notification) => {
    if (onNotificationPress) {
      onNotificationPress(notification);
    }
  };

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await markAsRead(notificationId);
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleDelete = async (notificationId: string) => {
    Alert.alert(
      "Delete Notification",
      "Are you sure you want to delete this notification?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteNotification(notificationId);
              // Refresh notifications after successful delete to ensure sync
              await fetchNotifications();
            } catch (error) {
              console.error("Failed to delete notification:", error);
              Alert.alert(
                "Error",
                "Failed to delete notification. Please try again."
              );
            }
          },
        },
      ]
    );
  };

  const handleRefresh = async () => {
    try {
      await fetchNotifications();
    } catch (error) {
      console.error("Failed to refresh notifications:", error);
    }
  };

  const renderNotification = ({ item }: { item: Notification }) => (
    <NotificationItem
      notification={item}
      onPress={handleNotificationPress}
      onMarkAsRead={handleMarkAsRead}
      onDelete={handleDelete}
    />
  );

  if (error) {
    return (
      <ThemedView style={styles.container}>
        <ErrorState error={error} onRetry={handleRefresh} />
      </ThemedView>
    );
  }

  if (!isLoading && notifications.length === 0 && showEmptyState) {
    return (
      <ThemedView style={styles.container}>
        <EmptyState />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={notifications.slice(0, limit)}
        renderItem={renderNotification}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={colors.text}
            colors={[colors.tint]}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={showEmptyState ? EmptyState : null}
      />
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderWidth: 1,
  },
  listContent: {
    paddingVertical: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 16,
    textAlign: "center",
    // lineHeight: 24,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    textAlign: "center",
    // lineHeight: 20,
  },
});
