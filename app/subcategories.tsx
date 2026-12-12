import CategoryCardWithImage from "@/components/CategoryCardWithImage";
import BackButton from "@/components/ui/BackButton";
import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { useSubcategories } from "../hooks/useSubcategories";

export default function SubcategoriesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { categoryId, categoryIds, categoryName } = useLocalSearchParams<{
    categoryId?: string;
    categoryIds?: string;
    categoryName?: string;
  }>();
  const { subcategories, loading, error } = useSubcategories(
    categoryId,
    categoryIds,
  );

  const handleSubcategoryPress = (
    subcategoryId: string,
    subcategoryName: string,
  ) => {
    router.push({
      pathname: "/SearchResults",
      params: {
        subcategoryId,
        subcategoryName,
      },
    });
  };

  const title =
    (Array.isArray(categoryName) ? categoryName[0] : categoryName)?.trim() ||
    "Subcategories";

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text
          style={[styles.headerTitle, { color: colors.darkText }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <View style={styles.placeholder} />
      </View>

      {/* Loading State */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {/* Error State */}
      {error && !loading && (
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: colors.error }]}>
            {error}
          </Text>
        </View>
      )}

      {/* Empty State */}
      {!loading && !error && subcategories.length === 0 && (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No subcategories found
          </Text>
        </View>
      )}

      {/* Subcategories Grid */}
      {!loading && !error && subcategories.length > 0 && (
        <FlatList
          data={subcategories}
          renderItem={({ item }) => (
            <CategoryCardWithImage
              item={{ id: item.id, name: item.name, image: item.image }}
              onPress={(id, name) => handleSubcategoryPress(id, name)}
            />
          )}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.categoriesList}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  placeholder: {
    width: widthToDp(12),
  },
  categoriesList: {
    padding: widthToDp(4),
  },
  row: {
    justifyContent: "space-between",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: widthToDp(5),
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    textAlign: "center",
  },
});
