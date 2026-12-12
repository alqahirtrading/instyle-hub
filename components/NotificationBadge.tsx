import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { Colors } from "../constants/Colors";
import { useColorScheme } from "../hooks/useColorScheme";

interface NotificationBadgeProps {
  count: number;
  onPress?: () => void;
  size?: "small" | "medium" | "large";
  showZero?: boolean;
  maxCount?: number;
}

export const NotificationBadge: React.FC<NotificationBadgeProps> = ({
  count,
  onPress,
  size = "medium",
  showZero = false,
  maxCount = 99,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  if (count === 0 && !showZero) {
    return null;
  }

  const displayCount = count > maxCount ? `${maxCount}+` : count.toString();

  const getSizeStyles = () => {
    switch (size) {
      case "small":
        return {
          container: styles.smallContainer,
          text: styles.smallText,
          minWidth: 16,
          height: 16,
        };
      case "large":
        return {
          container: styles.largeContainer,
          text: styles.largeText,
          minWidth: 24,
          height: 24,
        };
      default: // medium
        return {
          container: styles.mediumContainer,
          text: styles.mediumText,
          minWidth: 20,
          height: 20,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <TouchableOpacity
      style={[
        styles.badge,
        sizeStyles.container,
        {
          backgroundColor: "#EF4444", // Red color for notifications
          minWidth: sizeStyles.minWidth,
          height: sizeStyles.height,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={[styles.badgeText, sizeStyles.text]}>{displayCount}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    top: -8,
    right: -8,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  smallContainer: {
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  mediumContainer: {
    borderRadius: 10,
    paddingHorizontal: 6,
  },
  largeContainer: {
    borderRadius: 12,
    paddingHorizontal: 8,
  },
  badgeText: {
    color: "#FFFFFF",
    fontWeight: "600",
    textAlign: "center",
  },
  smallText: {
    fontSize: 10,
  },
  mediumText: {
    fontSize: 12,
  },
  largeText: {
    fontSize: 14,
  },
});
