import React from "react";
import { StyleSheet, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import SkeletonBox from "./SkeletonBox";

export default function MerchantProductSkeleton() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.productCard, { backgroundColor: colors.background }]}>
      {/* Header row */}
      <View style={styles.productHeader}>
        <SkeletonBox
          width={widthToDp(16)}
          height={widthToDp(16)}
          borderRadius={8}
        />
        <View style={styles.productInfo}>
          <SkeletonBox width="70%" height={heightToDp(2)} borderRadius={4} />
          <SkeletonBox
            width="40%"
            height={heightToDp(1.5)}
            borderRadius={4}
            style={styles.rowGap}
          />
          <SkeletonBox
            width={widthToDp(20)}
            height={heightToDp(1.8)}
            borderRadius={4}
            style={styles.rowGap}
          />
        </View>
        <SkeletonBox
          width={widthToDp(15)}
          height={heightToDp(1.5)}
          borderRadius={4}
        />
      </View>

      {/* Description */}
      <View style={styles.productDetails}>
        <SkeletonBox width="90%" height={heightToDp(1.5)} borderRadius={4} />
        <SkeletonBox
          width="50%"
          height={heightToDp(1.5)}
          borderRadius={4}
          style={styles.rowGap}
        />
      </View>

      {/* Action buttons */}
      <View style={styles.productActions}>
        <SkeletonBox width="48%" height={heightToDp(4.5)} borderRadius={8} />
        <SkeletonBox width="48%" height={heightToDp(4.5)} borderRadius={8} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  productCard: {
    borderRadius: 12,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productHeader: {
    flexDirection: "row",
    marginBottom: heightToDp(1.5),
  },
  productInfo: {
    flex: 1,
    marginLeft: widthToDp(3),
    justifyContent: "center",
  },
  rowGap: {
    marginTop: heightToDp(0.5),
  },
  productDetails: {
    marginBottom: heightToDp(1.5),
  },
  productActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
