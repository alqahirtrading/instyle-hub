import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import HomepageSectionAnchor from "./HomepageSectionAnchor";
import { useHomepageSectionsContext } from "./HomepageSectionsProvider";

export default function HomepageSections() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const {
    loading,
    error,
    normalizedSections,
    hasMore,
    isLoadingMore,
    loadMoreSections,
  } = useHomepageSectionsContext();

  if (loading && normalizedSections.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (error && normalizedSections.length === 0) {
    return null;
  }

  if (normalizedSections.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <HomepageSectionAnchor anchor="end_of_feed" />
      {hasMore && (
        <View style={styles.footerLoadingContainer}>
          {isLoadingMore ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <TouchableOpacity
              style={[styles.loadMoreSectionsButton, { backgroundColor: colors.primary }]}
              onPress={loadMoreSections}
              activeOpacity={0.7}
            >
              <Text style={[styles.loadMoreSectionsText, { color: colors.background }]}>
                Load more sections
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  loadingContainer: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
  },
  footerLoadingContainer: {
    paddingVertical: heightToDp(2),
    alignItems: "center",
  },
  loadMoreSectionsButton: {
    paddingVertical: heightToDp(1.5),
    paddingHorizontal: widthToDp(8),
    borderRadius: 8,
  },
  loadMoreSectionsText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
