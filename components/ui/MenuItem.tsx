import { Image } from "expo-image";
import React from "react";
import { StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";
import { imagePath } from "../../assets/images/imagepath";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { ThemedText } from "../ThemedText";

interface MenuItemProps {
  icon: any;
  title: string;
  onPress?: () => void;
  showArrow?: boolean;
  isLogout?: boolean;
  containerStyle?: ViewStyle;
}

export default function MenuItem({
  icon,
  title,
  onPress,
  showArrow = true,
  isLogout = false,
  containerStyle,
}: MenuItemProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, containerStyle]}>
      <TouchableOpacity
        style={styles.menuItem}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <View style={styles.leftContent}>
          <Image
            source={icon}
            style={[
              styles.icon,
              // Tint icon red when using destructive/logout styling
              { tintColor: isLogout ? colors.danger : undefined },
            ]}
            contentFit="contain"
          />
          <ThemedText
            style={[
              styles.title,
              { color: isLogout ? colors.danger : colors.darkText },
            ]}
          >
            {title}
          </ThemedText>
        </View>
        {showArrow && (
          <Image
            source={imagePath.arrowRightIcon}
            style={styles.arrowIcon}
            contentFit="contain"
          />
        )}
      </TouchableOpacity>
      <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(5),
  },
  leftContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(3),
  },
  icon: {
    width: widthToDp(6),
    height: widthToDp(6),
  },
  title: {
    fontSize: widthToDp(4),
    fontWeight: "500",
    letterSpacing: 0.2,
  },
  arrowIcon: {
    width: widthToDp(1.5),
    height: widthToDp(3),
  },
  divider: {
    height: 1,
    width: "100%",
    opacity: 0.8,
  },
});
