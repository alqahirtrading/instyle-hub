import CategoryCardWithImage from "@/components/CategoryCardWithImage";
import BackButton from "@/components/ui/BackButton";
import { router } from "expo-router";
import React from "react";
import { FlatList, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useCategories } from "../hooks/useCategories";
import { useColorScheme } from "../hooks/useColorScheme";

export default function AllCategoriesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { categories, loading } = useCategories();

  const handleCategoryPress = (categoryId: string, categoryName: string) => {
    router.push({
      pathname: "/subcategories",
      params: { categoryId, categoryName },
    });
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          All Categories
        </Text>
        <View style={styles.placeholder} />
      </View>

      {/* Auto-scrollable Categories */}
      {/* <AutoScrollCategories
        categories={categories}
        onCategoryPress={handleCategoryPress}
      /> */}

      {/* All Categories Grid */}
      <FlatList
        data={categories}
        renderItem={({ item }) => (
          <CategoryCardWithImage
            item={item}
            onPress={(name) => handleCategoryPress(item.id, name)}
          />
        )}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.categoriesList}
        columnWrapperStyle={styles.row}
        showsVerticalScrollIndicator={false}
        refreshing={loading}
        onRefresh={() => {}}
      />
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
});
