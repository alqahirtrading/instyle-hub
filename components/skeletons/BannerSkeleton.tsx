import React from "react";
import { StyleSheet, View } from "react-native";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import SkeletonBox from "./SkeletonBox";

export default function BannerSkeleton() {
  return (
    <View style={styles.container}>
      <SkeletonBox width="100%" height={heightToDp(18.75)} borderRadius={8} />
      {/* Pagination dots */}
      <View style={styles.paginationContainer}>
        {[0, 1, 2].map((i) => (
          <SkeletonBox
            key={i}
            width={widthToDp(1.6)}
            height={widthToDp(1.6)}
            borderRadius={widthToDp(0.8)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(0.5),
    position: "relative",
  },
  paginationContainer: {
    position: "absolute",
    bottom: heightToDp(2),
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: widthToDp(2.13),
  },
});
