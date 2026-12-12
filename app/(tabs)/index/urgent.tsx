import BackButton from "@/components/ui/BackButton";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { goBackWithinApp } from "@/src/utils/goBackWithinApp";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SearchResultsListing as SearchResults } from "../../SearchResults";

// Keep SearchResults as a static import. A dynamic import() downloads it as a
// second bundle and Android kills the app with an out-of-memory error.
//
// The home tap waits until this screen's first render finishes. SearchResults
// is too large for that first render, so paint this shell, let the transition
// finish, then mount the listing.
export default function UrgentScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ searchQuery?: string | string[] }>();
  const rawTitle = Array.isArray(params.searchQuery)
    ? params.searchQuery[0]
    : params.searchQuery;
  const title = rawTitle?.trim() || "Urgent Delivery";
  const [showListing, setShowListing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowListing(true), 450);
    return () => clearTimeout(timer);
  }, []);

  if (showListing) {
    return <SearchResults />;
  }

  return (
    <View style={[styles.shell, { paddingTop: insets.top + heightToDp(2) }]}>
      <View style={styles.header}>
        <BackButton onPress={() => goBackWithinApp()} />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#5C843C" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: "#F2EEE1",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33),
  },
  title: {
    flex: 1,
    marginLeft: widthToDp(5),
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4),
    color: "#323135",
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
