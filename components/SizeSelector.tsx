import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface SizeSelectorProps {
  sizes: string[];
  selectedSize: string;
  onSizeSelect: (size: string) => void;
}

export default function SizeSelector({
  sizes,
  selectedSize,
  onSizeSelect,
}: SizeSelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={styles.container}>
      <View style={styles.sizeRow}>
        <Text style={[styles.title, { color: colors.darkText }]}>
          Select Size
        </Text>
        <Text style={[styles.sizeChartText, { color: colors.accent }]}>
          Size Chart
        </Text>
      </View>

      <View style={styles.sizeContainer}>
        {sizes.map((size) => (
          <TouchableOpacity
            key={size}
            style={[
              styles.sizeButton,
              selectedSize === size && styles.selectedSizeButton,
              selectedSize === size && { backgroundColor: colors.accent },
            ]}
            onPress={() => onSizeSelect(size)}
          >
            <Text
              style={[
                styles.sizeText,
                { color: colors.darkText },
                selectedSize === size && { color: colors.background },
              ]}
            >
              {size}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: heightToDp(2), // 16px
  },
  sizeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sizeChartText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    textDecorationLine: "underline",
  },
  title: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  sizeContainer: {
    flexDirection: "row",
    gap: widthToDp(3.2), // 12px
  },
  sizeButton: {
    paddingVertical: heightToDp(0.5), // 4px
    paddingHorizontal: widthToDp(2.13), // 8px
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.light.borderColor,
    alignItems: "center",
    justifyContent: "center",
    minWidth: widthToDp(8), // 32px
  },
  selectedSizeButton: {
    borderColor: Colors.light.primary,
  },
  sizeText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
});
