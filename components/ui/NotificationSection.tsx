import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface NotificationSectionProps {
  title: string;
  children: React.ReactNode;
}

export default function NotificationSection({
  title,
  children,
}: NotificationSectionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
        {title}
      </Text>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(2), // ~16px
  },
  sectionTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    // lineHeight: 19,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(1.5), // ~12px
  },
  content: {
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
});
