import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface PaymentCardProps {
  payment: {
    id: number;
    type: string;
    number: string;
    expiry: string;
    isDefault: boolean;
  };
  isSelected: boolean;
  onPress: () => void;
}

export const PaymentCard: React.FC<PaymentCardProps> = ({
  payment,
  isSelected,
  onPress,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          borderColor: isSelected ? colors.primary : colors.lightGray,
          backgroundColor: colors.background,
        },
      ]}
      onPress={onPress}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.type, { color: colors.text }]}>
            {payment.type}
          </Text>
          {payment.isDefault && (
            <View
              style={[styles.defaultBadge, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.defaultText, { color: colors.buttonText }]}>
                Default
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.number, { color: colors.secondaryText }]}>
          {payment.number}
        </Text>
        <Text style={[styles.expiry, { color: colors.secondaryText }]}>
          Expires {payment.expiry}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
  },
  content: {
    gap: heightToDp(1),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  type: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  number: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  expiry: {
    fontSize: widthToDp(3),
    fontFamily: "Poppins",
  },
  defaultBadge: {
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.5),
    borderRadius: 4,
  },
  defaultText: {
    fontSize: widthToDp(2.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
});
