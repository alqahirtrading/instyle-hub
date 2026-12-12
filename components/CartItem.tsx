import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface CartItemProps {
  productName: string;
  size: string;
  price: string;
  quantity: number;
  image: any;
  onIncrement: () => void;
  onDecrement: () => void;
  maxQuantity?: number;
  isAtMaxQuantity?: boolean;
}

const CartItemComponent: React.FC<CartItemProps> = ({
  productName,
  size,
  price,
  quantity,
  image,
  onIncrement,
  onDecrement,
  maxQuantity,
  isAtMaxQuantity = false,
}) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.background }]}>
        <View style={styles.imageContainer}>
          <Image
            source={image}
            style={styles.productImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={image?.uri || productName}
          />
        </View>

        <View style={styles.content}>
          <View style={styles.leftSection}>
            <View style={styles.productInfo}>
              <Text
                style={[styles.productName, { color: colors.text }]}
                numberOfLines={2}
              >
                {productName}
              </Text>
              <Text style={[styles.sizeText, { color: colors.secondaryText }]}>
                {size}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={[styles.priceText, { color: colors.primary }]}>
                {price}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.quantitySection}>
          <View style={styles.quantityControls}>
            <TouchableOpacity
              style={[
                styles.quantityButton,
                { backgroundColor: colors.lightGray },
              ]}
              onPress={onDecrement}
              activeOpacity={0.7}
            >
              <Text style={[styles.iconText, { color: colors.text }]}>−</Text>
            </TouchableOpacity>

            <View style={styles.quantityDisplay}>
              <Text style={[styles.quantityText, { color: colors.text }]}>
                {quantity}
              </Text>
              {maxQuantity ? (
                <Text
                  style={[
                    styles.maxQuantityText,
                    { color: colors.secondaryText },
                  ]}
                >
                  / {maxQuantity}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.quantityButton,
                {
                  backgroundColor: isAtMaxQuantity
                    ? colors.lightGray
                    : colors.primary,
                  opacity: isAtMaxQuantity ? 0.5 : 1,
                },
              ]}
              onPress={onIncrement}
              disabled={isAtMaxQuantity}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.iconText,
                  {
                    color: isAtMaxQuantity ? colors.secondaryText : "#FFFFFF",
                  },
                ]}
              >
                +
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

// Memoize CartItem to prevent unnecessary re-renders
export const CartItem = React.memo(
  CartItemComponent,
  (prevProps, nextProps) => {
    // Custom comparison function - only re-render if props actually changed
    return (
      prevProps.productName === nextProps.productName &&
      prevProps.size === nextProps.size &&
      prevProps.price === nextProps.price &&
      prevProps.quantity === nextProps.quantity &&
      prevProps.image?.uri === nextProps.image?.uri &&
      prevProps.maxQuantity === nextProps.maxQuantity &&
      prevProps.isAtMaxQuantity === nextProps.isAtMaxQuantity
    );
  },
);

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  imageContainer: {
    marginRight: 16,
  },
  productImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: "#F8F9FA",
  },
  content: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  leftSection: {
    flex: 1,
    marginRight: 12,
  },
  productInfo: {
    marginBottom: 8,
  },
  priceRow: {
    marginTop: 8,
  },
  productName: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: 16,
    // lineHeight: 22,
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  sizeText: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: 14,
    // lineHeight: 20,
    letterSpacing: 0.2,
    opacity: 0.7,
  },
  priceText: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: 18,
    // lineHeight: 24,
    letterSpacing: 0.2,
    flexShrink: 0,
  },
  quantitySection: {
    alignItems: "center",
    justifyContent: "center",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  quantityDisplay: {
    alignItems: "center",
    minWidth: 40,
  },
  quantityText: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: 16,
    // lineHeight: 20,
    letterSpacing: 0.2,
  },
  maxQuantityText: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: 12,
    // lineHeight: 16,
    letterSpacing: 0.2,
    marginTop: 2,
  },
  iconText: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
});
