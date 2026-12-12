import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface CartSummaryProps {
  subtotal: string;
  deliveryFee?: string; // Optional - hide in cart, show in checkout
  discount: string;
  total: string;
}

export const CartSummary: React.FC<CartSummaryProps> = ({
  subtotal,
  deliveryFee,
  discount,
  total,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={styles.container}>
      <View style={styles.summarySection}>
        <View style={styles.summaryRow}>
          <Text style={[styles.labelText, { color: colors.secondaryText }]}>
            Sub-total
          </Text>
          <Text style={[styles.valueText, { color: colors.text }]}>
            {subtotal}
          </Text>
        </View>
        {/* Only show delivery fee if provided (for checkout screen) */}
        {deliveryFee !== undefined && (
          <View style={styles.summaryRow}>
            <Text style={[styles.labelText, { color: colors.secondaryText }]}>
              Delivery Fee
            </Text>
            <Text
              style={[
                styles.valueText,
                {
                  color:
                    deliveryFee === "Free shipping"
                      ? colors.primary
                      : colors.text,
                  fontWeight: deliveryFee === "Free shipping" ? "600" : "500",
                },
              ]}
            >
              {deliveryFee}
            </Text>
          </View>
        )}
        {/* <View style={styles.summaryRow}>
          <Text style={[styles.labelText, { color: colors.secondaryText }]}>
            Discount
          </Text>
          <Text style={[styles.valueText, { color: colors.primary }]}>
            -{discount}
          </Text>
        </View> */}
      </View>

      <View style={styles.totalSection}>
        <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>
            {total}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "column",
    gap: 20,
  },
  summarySection: {
    flexDirection: "column",
    gap: 16,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  labelText: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: 16,
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  valueText: {
    fontFamily: "Poppins",
    fontWeight: "500",
    fontSize: 16,
    // lineHeight: 22,
    letterSpacing: 0.2,
    textAlign: "right",
  },
  totalSection: {
    flexDirection: "column",
    gap: 16,
  },
  divider: {
    height: 1,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: 18,
    // lineHeight: 24,
    letterSpacing: 0.2,
  },
  totalValue: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: 20,
    // lineHeight: 28,
    letterSpacing: 0.2,
    textAlign: "right",
  },
});
