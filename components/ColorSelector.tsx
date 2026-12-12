import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface ColorOption {
  name: string;
  value: string;
}

interface ColorSelectorProps {
  colors: ColorOption[];
  selectedColor: string;
  onColorSelect: (color: string) => void;
  productVariants?: any[]; // Add product variants for price comparison
  currentSize?: string; // Current selected size
  currentCondition?: string; // Current selected condition
  setVariantPrice: (price: number) => void;
  setVariantQuantity: (quantity: number) => void;
}

export default function ColorSelector({
  colors,
  selectedColor,
  onColorSelect,
  productVariants = [],
  currentSize = "",
  currentCondition = "",
  setVariantPrice,
  setVariantQuantity,
}: ColorSelectorProps) {
  const colorScheme = useColorScheme();
  const colors_theme = Colors[colorScheme ?? "light"];

  // Helper function to find variant price for a specific color
  const getVariantPrice = (colorName: string) => {
    console.log("🎨 ColorSelector - Finding price for color:", colorName);
    console.log("📦 Available variants:", productVariants);
    console.log("📋 Current selections:", { currentSize, currentCondition });

    const variant = productVariants.find((variant) => {
      const variantSize = variant.size || "";
      const variantColor = variant.color || "";
      const variantCondition = variant.condition || "";

      const sizeMatch = variantSize === currentSize;
      const colorMatch = variantColor.toLowerCase() === colorName.toLowerCase();
      const conditionMatch = variantCondition === currentCondition;
      const isActive = variant.status === "active";

      console.log("🔍 Checking variant:", {
        variant: {
          size: variantSize,
          color: variantColor,
          condition: variantCondition,
          status: variant.status,
          quantity: variant.quantity,
        },
        matches: { sizeMatch, colorMatch, conditionMatch, isActive },
        allMatch: sizeMatch && colorMatch && conditionMatch && isActive,
      });

      return sizeMatch && colorMatch && conditionMatch && isActive;
    });

    console.log("💰 Found variant for color:", colorName, variant);
    return variant?.price || null;
  };

  // Helper function to get variant quantity for debugging
  const getVariantQuantity = (colorName: string) => {
    const variant = productVariants.find((variant) => {
      const variantSize = variant.size || "";
      const variantColor = variant.color || "";
      const variantCondition = variant.condition || "";

      const sizeMatch = variantSize === currentSize;
      const colorMatch = variantColor.toLowerCase() === colorName.toLowerCase();
      const conditionMatch = variantCondition === currentCondition;
      const isActive = variant.status === "active";

      return sizeMatch && colorMatch && conditionMatch && isActive;
    });

    return variant?.quantity || 0;
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors_theme.darkText }]}>
        Select Color:{" "}
        {selectedColor.charAt(0).toUpperCase() + selectedColor.slice(1)}
      </Text>

      {/* Debug information */}

      <View style={styles.colorContainer}>
        {colors.map((color) => {
          const variantPrice = getVariantPrice(color.name);
          const variantQuantity = getVariantQuantity(color.name);
          const isSelected = selectedColor === color.name;

          console.log("🎨 Rendering color option:", {
            color: color.name,
            variantPrice,
            variantQuantity,
            isSelected,
            hasPrice: variantPrice !== null,
            hasStock: variantQuantity > 0,
          });

          return (
            <View key={color.name} style={styles.colorOptionContainer}>
              <TouchableOpacity
                style={[
                  styles.colorButton,
                  { backgroundColor: color.value },
                  isSelected && styles.selectedColorButton,
                  variantQuantity === 0 && styles.outOfStockButton,
                ]}
                onPress={() => {
                  console.log("🎨 Color selected:", color.name, {
                    price: variantPrice,
                    quantity: variantQuantity,
                    inStock: variantQuantity > 0,
                  });
                  setVariantPrice(variantPrice);
                  setVariantQuantity(variantQuantity);
                  onColorSelect(color.name);
                }}
                disabled={variantQuantity === 0}
              >
                {isSelected && <View style={styles.selectedIndicator} />}
                {variantQuantity === 0 && (
                  <View style={styles.outOfStockIndicator} />
                )}
              </TouchableOpacity>
              <View style={styles.variantInfo}>
                {variantPrice !== null && (
                  <Text
                    style={[
                      styles.priceText,
                      { color: colors_theme.secondaryText },
                    ]}
                  >
                    INR {variantPrice}
                  </Text>
                )}
                {variantQuantity !== null && (
                  <Text
                    style={[
                      styles.quantityText,
                      {
                        color:
                          variantQuantity === 0
                            ? colors_theme.danger
                            : variantQuantity <= 5
                            ? colors_theme.accent
                            : colors_theme.secondaryText,
                      },
                    ]}
                  >
                    {variantQuantity === 0
                      ? "Out of Stock"
                      : `${variantQuantity} left`}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: heightToDp(2), // 16px
  },
  title: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  colorContainer: {
    flexDirection: "row",
    gap: widthToDp(4.27), // 16px
  },
  colorButton: {
    width: widthToDp(6), // 24px
    height: widthToDp(6), // 24px
    borderRadius: widthToDp(3), // 12px
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  selectedColorButton: {
    borderWidth: 1.5,
    borderColor: "#6A70FF",
  },
  selectedIndicator: {
    width: widthToDp(2), // 8px
    height: widthToDp(2), // 8px
    borderRadius: widthToDp(1), // 4px
    backgroundColor: "white",
  },
  colorOptionContainer: {
    alignItems: "center",
    gap: heightToDp(0.5), // 4px
  },
  priceText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  outOfStockButton: {
    opacity: 0.5,
    borderColor: "#FF6B6B",
    borderWidth: 2,
  },
  outOfStockIndicator: {
    width: widthToDp(1.5), // 6px
    height: widthToDp(1.5), // 6px
    borderRadius: widthToDp(0.75), // 3px
    backgroundColor: "#FF6B6B",
    position: "absolute",
    top: -2,
    right: -2,
  },
  variantInfo: {
    alignItems: "center",
    gap: heightToDp(0.25), // 2px
  },
  quantityText: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  debugContainer: {
    marginBottom: heightToDp(1), // 8px
    padding: widthToDp(2), // 8px
    backgroundColor: "#F0F0F0",
    borderRadius: 4,
  },
  debugText: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.25), // 2px
  },
});
