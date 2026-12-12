import CategoryCardWithImage from "@/components/CategoryCardWithImage";
import { router } from "expo-router";
import React from "react";
import { FlatList, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useCategories } from "../../hooks/useCategories";
import { useColorScheme } from "../../hooks/useColorScheme";

export default function CategoriesTabScreen() {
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

      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Categories
        </Text>
      </View>

      <FlatList
        data={categories}
        renderItem={({ item }) => (
          <CategoryCardWithImage item={item} onPress={handleCategoryPress} />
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
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  categoriesList: {
    padding: widthToDp(4),
  },
  row: {
    justifyContent: "space-between",
  },
});
