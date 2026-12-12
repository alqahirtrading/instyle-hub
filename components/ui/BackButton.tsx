import { imagePath } from "@/assets/images/imagepath";
import { goBackWithinApp } from "@/src/utils/goBackWithinApp";
import React from "react";
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { Colors } from "../../constants/Colors";
import { widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

interface BackButtonProps {
  onPress?: () => void;
  containerStyle?: ViewStyle;
  iconColor?: string;
  size?: "small" | "medium" | "large";
}

export default function BackButton({
  onPress,
  containerStyle,
  iconColor,
  size = "medium",
}: BackButtonProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      goBackWithinApp();
    }
  };

  const getSizeStyle = (): ViewStyle => {
    switch (size) {
      case "small":
        return {
          width: widthToDp(10), // 40px
          height: widthToDp(10), // 40px
        };
      case "large":
        return {
          width: widthToDp(12), // 48px
          height: widthToDp(12), // 48px
        };
      default: // medium
        return {
          width: widthToDp(11), // 44px
          height: widthToDp(11), // 44px
        };
    }
  };

  const getIconSize = (): number => {
    switch (size) {
      case "small":
        return widthToDp(3); // 12px
      case "large":
        return widthToDp(4); // 16px
      default: // medium
        return widthToDp(3.5); // 14px
    }
  };

  const getLineWidth = (): number => {
    switch (size) {
      case "small":
        return 1.5;
      case "large":
        return 2.5;
      default: // medium
        return 2;
    }
  };

  return (
    <TouchableOpacity
      style={[styles.container, getSizeStyle(), containerStyle]}
      onPress={handlePress}
      activeOpacity={0.45}
      delayPressIn={0}
      hitSlop={20}
    >
      {/* Back Arrow Icon using View components */}
      <View style={styles.iconContainer}>
        {/* Horizontal line */}
        <Image source={imagePath.backButton} style={[styles.horizontalLine]} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  iconContainer: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: Colors.light.backButton,
    padding: 10,
    borderRadius: 100,
  },
  horizontalLine: {
    width: widthToDp(4),
    height: widthToDp(4),
    resizeMode: "contain",
  },
  arrowLine: {
    position: "absolute",
    borderRadius: 1,
  },
});
