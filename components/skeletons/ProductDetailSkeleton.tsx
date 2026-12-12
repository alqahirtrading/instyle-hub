import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import SkeletonBox from "./SkeletonBox";

export default function ProductDetailSkeleton() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <SkeletonBox
          width={widthToDp(10)}
          height={widthToDp(10)}
          borderRadius={8}
        />
        <SkeletonBox
          width={widthToDp(40)}
          height={heightToDp(3)}
          borderRadius={4}
        />
        <View style={{ width: widthToDp(10) }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Image Gallery */}
        <SkeletonBox
          width="100%"
          height={heightToDp(45)}
          borderRadius={0}
          style={styles.imageGallery}
        />

        {/* Product Info */}
        <View style={styles.productInfo}>
          {/* Product Name */}
          <SkeletonBox width="70%" height={heightToDp(2.8)} borderRadius={4} />

          {/* SKU */}
          <SkeletonBox
            width="30%"
            height={heightToDp(1.8)}
            borderRadius={4}
            style={styles.skuSkeleton}
          />

          {/* Price and Rating row */}
          <View style={styles.priceRatingContainer}>
            <SkeletonBox
              width={widthToDp(25)}
              height={heightToDp(2.5)}
              borderRadius={4}
            />
            <View style={styles.ratingContainer}>
              <SkeletonBox
                width={widthToDp(20)}
                height={heightToDp(2)}
                borderRadius={4}
              />
            </View>
          </View>

          {/* Stock Info */}
          <View style={styles.stockInfo}>
            <SkeletonBox
              width={widthToDp(20)}
              height={heightToDp(2)}
              borderRadius={4}
            />
            <SkeletonBox
              width={widthToDp(25)}
              height={heightToDp(1.8)}
              borderRadius={4}
            />
          </View>

          {/* Quantity Selector */}
          <View style={styles.quantityContainer}>
            <SkeletonBox width="70%" height={heightToDp(5)} borderRadius={8} />
            <SkeletonBox
              width={widthToDp(6)}
              height={widthToDp(6)}
              borderRadius={4}
            />
            <SkeletonBox
              width={widthToDp(6)}
              height={widthToDp(6)}
              borderRadius={4}
            />
          </View>

          {/* Divider */}
          <SkeletonBox
            width="100%"
            height={1}
            borderRadius={0}
            style={styles.divider}
          />

          {/* Variants */}
          <SkeletonBox width="40%" height={heightToDp(2.2)} borderRadius={4} />
          <View style={styles.variantsList}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBox
                key={i}
                width={widthToDp(22)}
                height={heightToDp(5)}
                borderRadius={12}
              />
            ))}
          </View>

          {/* Description */}
          <SkeletonBox
            width="50%"
            height={heightToDp(2.2)}
            borderRadius={4}
            style={styles.descriptionTitle}
          />
          <SkeletonBox width="100%" height={heightToDp(8)} borderRadius={4} />
        </View>
      </ScrollView>

      {/* Bottom Button */}
      <View style={[styles.bottomContainer, { paddingBottom: insets.bottom }]}>
        <SkeletonBox width="100%" height={heightToDp(6)} borderRadius={8} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5.33),
    paddingVertical: heightToDp(1.5),
  },
  scrollView: {
    flex: 1,
  },
  imageGallery: {
    marginBottom: heightToDp(2),
  },
  productInfo: {
    paddingHorizontal: widthToDp(5.33),
  },
  skuSkeleton: {
    marginTop: heightToDp(1),
  },
  priceRatingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: heightToDp(1.5),
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  stockInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: heightToDp(1.5),
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.67),
    marginTop: heightToDp(2),
  },
  divider: {
    marginVertical: heightToDp(2),
  },
  variantsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(2),
    marginTop: heightToDp(1),
    marginBottom: heightToDp(2),
  },
  descriptionTitle: {
    marginBottom: heightToDp(1),
  },
  bottomContainer: {
    paddingHorizontal: widthToDp(5.33),
    paddingVertical: heightToDp(2),
    borderTopWidth: 1,
    borderTopColor: "#E0E0E5",
  },
});
