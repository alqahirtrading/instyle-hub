import { imagePath } from "@/assets/images/imagepath";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import BackButton from "./BackButton";

interface NotificationHeaderProps {
  title: string;
  onBackPress?: () => void;
}

export default function NotificationHeader({
  title,
  onBackPress,
}: NotificationHeaderProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerRow}>
        <BackButton onPress={onBackPress} />
        <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>
        <TouchableOpacity style={styles.bellButton}>
          <Image source={imagePath.notificationIcon} style={styles.bellIcon} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // ~16px
    paddingBottom: heightToDp(1.5), // ~12px
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    // lineHeight: 24,
    flex: 1,
    textAlign: "center",
  },
  bellButton: {
    width: widthToDp(11.73), // 44px
    height: widthToDp(11.73), // 44px
    justifyContent: "center",
    alignItems: "center",
  },
  bellIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
});
