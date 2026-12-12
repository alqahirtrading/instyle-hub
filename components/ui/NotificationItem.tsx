import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface NotificationItemProps {
  icon: any; // Image source
  title: string;
  message: string;
  onPress: () => void;
}

export default function NotificationItem({
  icon,
  title,
  message,
  onPress,
}: NotificationItemProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.iconContainer}>
        <Image source={icon} style={styles.icon} resizeMode="contain" />
      </View>

      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>
        <Text style={[styles.message, { color: colors.secondaryText }]}>
          {message}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // ~16px
  },
  iconContainer: {
    width: widthToDp(10.67), // 40px
    height: widthToDp(10.67), // 40px
    justifyContent: "center",
    alignItems: "center",
    marginRight: widthToDp(4), // 15px
  },
  icon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  content: {
    flex: 1,
    justifyContent: "center",
  },
  title: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    // lineHeight: 18,
    marginBottom: heightToDp(0.5), // ~4px
  },
  message: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 17,
  },
});
