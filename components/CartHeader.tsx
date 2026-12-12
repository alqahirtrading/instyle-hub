import { imagePath } from "@/assets/images/imagepath";
import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import BackButton from "./ui/BackButton";

interface CartHeaderProps {
  onBackPress: () => void;
  onNotificationPress: () => void;
}

export const CartHeader: React.FC<CartHeaderProps> = ({
  onBackPress,
  onNotificationPress,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={styles.container}>
      <BackButton onPress={onBackPress} />
      <Text style={[styles.title, { color: colors.text }]}>My Cart</Text>
      <TouchableOpacity
        style={styles.notificationButton}
        onPress={onNotificationPress}
      >
        <Image
          source={imagePath.notificationIcon}
          style={styles.notificationIcon}
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 44,
    // paddingHorizontal: 20,
  },
  notificationIcon: {
    width: 24,
    height: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "center",
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: 24,
    // lineHeight: 36,
    textAlign: "center",
    flex: 1,
  },
  notificationButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
});
