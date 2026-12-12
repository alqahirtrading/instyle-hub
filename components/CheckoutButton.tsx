import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

interface CheckoutButtonProps {
  onPress: () => void;
  text?: string;
}

export const CheckoutButton: React.FC<CheckoutButtonProps> = ({
  onPress,
  text = "Go To Checkout",
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: colors.primary }]}
      onPress={onPress}
    >
      <Text style={[styles.buttonText, { color: colors.buttonText }]}>
        {text}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    width: 335,
  },
  buttonText: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: 16,
    // lineHeight: 24,
    letterSpacing: 0.2,
  },
});
