import React from "react";
import { StyleProp, StyleSheet, Text, TextStyle, ViewStyle } from "react-native";
import { TouchableOpacity } from "react-native-gesture-handler";
import { heightToDp, widthToDp } from "../constants/Responsive";

type ViewAllButtonProps = {
  onPress: () => void;
  label?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  /** Filled green chip (special sections) vs plain text link */
  variant?: "chip" | "text";
};

/**
 * Uses gesture-handler TouchableOpacity so the first tap works inside the
 * home FlatList (RN Pressable/TouchableOpacity often need a second tap).
 */
export default function ViewAllButton({
  onPress,
  label = "View All",
  accessibilityLabel,
  style,
  textStyle,
  variant = "chip",
}: ViewAllButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={16}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[
        variant === "chip" ? styles.chip : styles.textWrap,
        style,
      ]}
    >
      <Text
        style={[
          variant === "chip" ? styles.chipText : styles.linkText,
          textStyle,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: widthToDp(3.2),
    paddingVertical: heightToDp(0.85),
    borderRadius: 999,
    backgroundColor: "#115740",
    zIndex: 10,
  },
  chipText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
    letterSpacing: 0.1,
    color: "#FFFFFF",
  },
  textWrap: {
    zIndex: 10,
    paddingVertical: heightToDp(0.4),
    paddingHorizontal: widthToDp(1),
  },
  linkText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
