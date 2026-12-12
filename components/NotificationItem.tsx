import { Ionicons } from "@expo/vector-icons";
import React, { useRef } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";
import { Notification, NotificationType } from "../src/types/notifications";
import { ThemedText } from "./ThemedText";

interface NotificationItemProps {
  notification: Notification;
  onPress?: (notification: Notification) => void;
  onMarkAsRead?: (notificationId: string) => void;
  onDelete?: (notificationId: string) => void;
}

const getNotificationIcon = (
  type: NotificationType
): keyof typeof Ionicons.glyphMap => {
  switch (type) {
    case NotificationType.ORDER_UPDATE:
    case NotificationType.ORDER_DELIVERED:
    case NotificationType.ORDER_SHIPPED:
    case NotificationType.ORDER_CANCELLED:
      return "bag-outline";
    case NotificationType.PAYMENT_SUCCESS:
      return "checkmark-circle-outline";
    case NotificationType.PAYMENT_FAILED:
      return "close-circle-outline";
    case NotificationType.PRODUCT_UPDATE:
    case NotificationType.PRICE_DROP:
    case NotificationType.STOCK_LOW:
      return "cube-outline";
    case NotificationType.REVIEW_REQUEST:
      return "star-outline";
    case NotificationType.PROMOTION:
      return "gift-outline";
    case NotificationType.SYSTEM:
      return "settings-outline";
    default:
      return "notifications-outline";
  }
};

const getNotificationColor = (
  type: NotificationType,
  colorScheme: "light" | "dark"
): string => {
  const colors = Colors[colorScheme];

  switch (type) {
    case NotificationType.PAYMENT_SUCCESS:
    case NotificationType.ORDER_DELIVERED:
      return "#10B981"; // Green
    case NotificationType.PAYMENT_FAILED:
    case NotificationType.ORDER_CANCELLED:
      return "#EF4444"; // Red
    case NotificationType.ORDER_UPDATE:
    case NotificationType.ORDER_SHIPPED:
      return "#3B82F6"; // Blue
    case NotificationType.PRICE_DROP:
    case NotificationType.PROMOTION:
      return "#F59E0B"; // Amber
    case NotificationType.STOCK_LOW:
      return "#F97316"; // Orange
    case NotificationType.REVIEW_REQUEST:
      return "#8B5CF6"; // Purple
    case NotificationType.SYSTEM:
      return colors.text;
    default:
      return colors.text;
  }
};

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onPress,
  onMarkAsRead,
  onDelete,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const actionButtonPressed = useRef(false);

  const iconName = getNotificationIcon(notification.type);
  const iconColor = getNotificationColor(notification.type, colorScheme);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60)
    );

    if (diffInHours < 1) {
      return "Just now";
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else if (diffInHours < 48) {
      return "Yesterday";
    } else {
      return date.toLocaleDateString();
    }
  };

  const handlePress = () => {
    // Skip if an action button was pressed
    if (actionButtonPressed.current) {
      actionButtonPressed.current = false;
      return;
    }
    if (onPress) {
      onPress(notification);
    }
    if (!notification.read && onMarkAsRead) {
      onMarkAsRead(notification.id);
    }
  };

  const handleDelete = () => {
    actionButtonPressed.current = true;
    if (onDelete) {
      onDelete(notification.id);
    }
    // Reset after a short delay to allow the delete to process
    setTimeout(() => {
      actionButtonPressed.current = false;
    }, 100);
  };

  const handleMarkAsReadPress = () => {
    actionButtonPressed.current = true;
    if (onMarkAsRead) {
      onMarkAsRead(notification.id);
    }
    // Reset after a short delay
    setTimeout(() => {
      actionButtonPressed.current = false;
    }, 100);
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: notification.read
            ? colors.background
            : colors.background + "80",
          borderLeftColor: iconColor,
          borderWidth: 1,
          borderColor: Colors.light.primary,
        },
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name={iconName} size={24} color={iconColor} />
          {!notification.read && (
            <View style={[styles.unreadDot, { backgroundColor: iconColor }]} />
          )}
        </View>

        <View style={styles.textContainer}>
          <ThemedText style={[styles.title, { color: colors.text }]}>
            {notification.title}
          </ThemedText>
          <ThemedText style={[styles.message, { color: colors.text + "CC" }]}>
            {notification.message}
          </ThemedText>
          <ThemedText style={[styles.timestamp, { color: colors.text + "80" }]}>
            {formatDate(notification.created_at)}
          </ThemedText>
        </View>

        <View style={styles.actions}>
          {!notification.read && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleMarkAsReadPress}
            >
              <Ionicons name="checkmark" size={16} color={colors.text + "80"} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.actionButton} onPress={handleDelete}>
            <Ionicons
              name="trash-outline"
              size={16}
              color={colors.text + "80"}
            />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  content: {
    flexDirection: "row",
    padding: 16,
    alignItems: "flex-start",
  },
  iconContainer: {
    marginRight: 12,
    position: "relative",
  },
  unreadDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  message: {
    fontSize: 14,
    // lineHeight: 20,
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    padding: 4,
    borderRadius: 4,
  },
});
