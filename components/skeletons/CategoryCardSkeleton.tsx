import React from "react";
import { StyleSheet, View } from "react-native";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import SkeletonBox from "./SkeletonBox";

export default function CategoryCardSkeleton() {
  return (
    <View style={styles.container}>
      <SkeletonBox
        width={widthToDp(18)}
        height={heightToDp(4)}
        borderRadius={1000}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: widthToDp(1.07),
    minWidth: widthToDp(16),
  },
});
