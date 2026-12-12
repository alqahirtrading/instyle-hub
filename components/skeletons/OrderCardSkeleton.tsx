import React from "react";
import { StyleSheet, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import SkeletonBox from "./SkeletonBox";

export default function OrderCardSkeleton() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.orderCard, { backgroundColor: colors.background }]}>
      {/* Header row */}
      <View style={styles.orderHeader}>
        <SkeletonBox
          width={widthToDp(35)}
          height={heightToDp(2.2)}
          borderRadius={4}
        />
        <SkeletonBox
          width={widthToDp(20)}
          height={heightToDp(2)}
          borderRadius={8}
        />
      </View>

      {/* Details row */}
      <View style={styles.orderDetails}>
        <SkeletonBox
          width={widthToDp(22)}
          height={heightToDp(1.8)}
          borderRadius={4}
        />
        <SkeletonBox
          width={widthToDp(18)}
          height={heightToDp(2)}
          borderRadius={4}
        />
      </View>

      {/* Items section */}
      <View style={styles.orderItems}>
        <SkeletonBox width="60%" height={heightToDp(1.8)} borderRadius={4} />
        <SkeletonBox
          width="40%"
          height={heightToDp(1.5)}
          borderRadius={4}
          style={styles.itemRow}
        />
      </View>

      {/* Button */}
      <SkeletonBox
        width={widthToDp(28)}
        height={heightToDp(4.5)}
        borderRadius={widthToDp(3)}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orderCard: {
    borderRadius: widthToDp(3),
    padding: widthToDp(5),
    marginBottom: heightToDp(2.5),
    marginHorizontal: widthToDp(1),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.04)",
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1.5),
    paddingBottom: heightToDp(1),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.06)",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1.5),
  },
  orderItems: {
    marginBottom: heightToDp(2),
    backgroundColor: "#F9FAFB",
    borderRadius: widthToDp(2),
    padding: widthToDp(3),
  },
  itemRow: {
    marginTop: heightToDp(0.8),
  },
  button: {
    alignSelf: "flex-end",
  },
});
