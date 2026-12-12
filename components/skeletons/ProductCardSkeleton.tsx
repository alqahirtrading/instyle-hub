import React from "react";
import { StyleSheet, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import SkeletonBox from "./SkeletonBox";

interface ProductCardSkeletonProps {
  variant?: "special" | "simple" | "default";
}

export default function ProductCardSkeleton({
  variant = "default",
}: ProductCardSkeletonProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const cardWidth =
    variant === "special"
      ? widthToDp(36.67)
      : variant === "simple"
      ? widthToDp(28)
      : widthToDp(40.67);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.backButton || "#F5F5F5", width: cardWidth },
      ]}
    >
      {/* Image placeholder */}
      <SkeletonBox width="100%" height={widthToDp(32)} borderRadius={12} />

      {/* Product info */}
      <View style={styles.productInfo}>
        {/* Product name */}
        <SkeletonBox
          width="80%"
          height={heightToDp(2)}
          borderRadius={4}
          style={styles.nameSkeleton}
        />

        {/* Price row */}
        <View style={styles.priceContainer}>
          <SkeletonBox
            width={widthToDp(15)}
            height={heightToDp(1.8)}
            borderRadius={4}
          />
          <SkeletonBox
            width={widthToDp(10)}
            height={heightToDp(1.5)}
            borderRadius={4}
          />
        </View>

        {/* Rating */}
        <SkeletonBox
          width={widthToDp(18)}
          height={heightToDp(1.5)}
          borderRadius={4}
          style={styles.ratingSkeleton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: "hidden",
    marginBottom: heightToDp(1.5),
  },
  productInfo: {
    padding: widthToDp(2),
    paddingTop: widthToDp(1.6),
  },
  nameSkeleton: {
    marginBottom: heightToDp(0.75),
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.33),
    marginBottom: heightToDp(0.5),
  },
  ratingSkeleton: {
    marginTop: heightToDp(0.25),
  },
});
