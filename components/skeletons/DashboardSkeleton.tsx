import React from "react";
import { StyleSheet, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import SkeletonBox from "./SkeletonBox";

export default function DashboardSkeleton() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header Skeleton */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <SkeletonBox
            width={widthToDp(30)}
            height={heightToDp(3)}
            borderRadius={4}
          />
          <SkeletonBox
            width={widthToDp(50)}
            height={heightToDp(1.5)}
            borderRadius={4}
            style={styles.headerSubtitle}
          />
        </View>
        <SkeletonBox
          width={widthToDp(12)}
          height={widthToDp(12)}
          borderRadius={widthToDp(6)}
        />
      </View>

      {/* Metrics Grid Skeleton */}
      <View style={styles.metricsGrid}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <View
            key={i}
            style={[
              styles.metricCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.borderColor,
              },
            ]}
          >
            {/* Icon skeleton */}
            <SkeletonBox
              width={widthToDp(12)}
              height={widthToDp(12)}
              borderRadius={widthToDp(6)}
              style={styles.metricIcon}
            />
            {/* Value skeleton */}
            <SkeletonBox
              width="70%"
              height={heightToDp(2.5)}
              borderRadius={4}
              style={styles.metricValue}
            />
            {/* Title skeleton */}
            <SkeletonBox
              width="50%"
              height={heightToDp(1.5)}
              borderRadius={4}
              style={styles.metricTitle}
            />
          </View>
        ))}
      </View>

      {/* Quick Stats Section Skeleton */}
      <View style={styles.quickStatsContainer}>
        <SkeletonBox
          width={widthToDp(25)}
          height={heightToDp(2.5)}
          borderRadius={4}
          style={styles.sectionTitle}
        />
        <View style={styles.quickStatsGrid}>
          <View
            style={[
              styles.quickStatCard,
              { backgroundColor: colors.primary + "10" },
            ]}
          >
            <SkeletonBox
              width="60%"
              height={heightToDp(3)}
              borderRadius={4}
              style={styles.quickStatValue}
            />
            <SkeletonBox
              width="80%"
              height={heightToDp(1.5)}
              borderRadius={4}
              style={styles.quickStatLabel}
            />
          </View>
          <View
            style={[
              styles.quickStatCard,
              { backgroundColor: colors.success + "10" },
            ]}
          >
            <SkeletonBox
              width="60%"
              height={heightToDp(3)}
              borderRadius={4}
              style={styles.quickStatValue}
            />
            <SkeletonBox
              width="80%"
              height={heightToDp(1.5)}
              borderRadius={4}
              style={styles.quickStatLabel}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(2), // 16px
    paddingBottom: heightToDp(4), // 32px
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(3), // 24px
  },
  headerContent: {
    flex: 1,
  },
  headerSubtitle: {
    marginTop: heightToDp(0.5), // 4px
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: heightToDp(3), // 24px
  },
  metricCard: {
    width: "48%",
    padding: widthToDp(4), // 15px
    borderRadius: widthToDp(3.2), // 12px
    borderWidth: 1,
    marginBottom: heightToDp(2), // 16px
  },
  metricIcon: {
    marginBottom: heightToDp(1.5), // 12px
  },
  metricValue: {
    marginBottom: heightToDp(0.5), // 4px
  },
  metricTitle: {
    marginTop: heightToDp(0.25), // 2px
  },
  quickStatsContainer: {
    marginBottom: heightToDp(3), // 24px
  },
  sectionTitle: {
    marginBottom: heightToDp(2), // 16px
  },
  quickStatsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  quickStatCard: {
    width: "48%",
    padding: widthToDp(4), // 15px
    borderRadius: widthToDp(3.2), // 12px
    alignItems: "center",
  },
  quickStatValue: {
    marginBottom: heightToDp(0.5), // 4px
  },
  quickStatLabel: {
    marginTop: heightToDp(0.25), // 2px
  },
});
