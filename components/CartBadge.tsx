import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface CartBadgeProps {
  count: number;
}

export function CartBadge({ count }: CartBadgeProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  if (count <= 0) {
    return null;
  }

  return (
    <View style={[styles.badge, { backgroundColor: colors.primary }]}>
      <Text style={[styles.badgeText, { color: colors.background }]}>
        {count > 99 ? "99+" : count.toString()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    top: -heightToDp(0.5),
    right: -widthToDp(1),
    minWidth: widthToDp(4),
    height: widthToDp(4),
    borderRadius: widthToDp(2),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(0.5),
    borderWidth: 1,
    borderColor: "white",
  },
  badgeText: {
    fontSize: widthToDp(2.2),
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
