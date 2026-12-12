import { router } from "expo-router";
import React from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, width, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import { useColorScheme } from "../hooks/useColorScheme";
import { HomepageSection } from "../hooks/useHomepageSections";
import { useSavedProducts } from "../hooks/useSavedProducts";
import { useUserProfile } from "../hooks/useUserProfile";
import { Subcategory } from "../src/types/categories";
import { Product } from "../src/types/products";
import { navigateHomepageViewAll } from "../src/utils/homepageViewAllParams";
import SubcategoryRailCard from "./homepage/SubcategoryRailCard";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";

interface HomepageSimpleSectionProps {
  section: HomepageSection;
  limit?: number;
}

export default function HomepageSimpleSection({
  section,
  limit = 4,
}: HomepageSimpleSectionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { isAuthenticated } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();

  const isSubcategoryRail = section.displayMode === "subcategories";
  const subcategories = section.subcategories ?? [];

  const validProducts = section.products.filter(
    (product) =>
      product && product.id && product.name && product.status === "active",
  );
  const displayedProducts = validProducts.slice(0, limit);

  const renderProductItem = ({ item }: { item: Product }) => {
    return (
      <ProductCard
        product={item}
        isSaved={isProductSaved(item.id)}
        toggleSaveProduct={toggleSaveProduct}
        isAuthenticated={isAuthenticated}
        variant="home"
      />
    );
  };

  const handleSubcategoryPress = (subcategory: Subcategory) => {
    router.push({
      pathname: "/SearchResults",
      params: {
        subcategoryId: subcategory.id,
        searchQuery: subcategory.name,
      },
    });
  };

  const handleViewAll = () => {
    if (isSubcategoryRail) {
      const categoryIds = section.categoryIds ?? [];
      if (categoryIds.length > 0) {
        router.push({
          pathname: "/subcategories",
          params: {
            categoryIds: categoryIds.join(","),
            categoryId: categoryIds[0],
            categoryName: section.title,
          },
        });
        return;
      }
    }

    navigateHomepageViewAll(section);
  };

  if (isSubcategoryRail) {
    if (subcategories.length === 0) {
      return null;
    }

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            {section.title}
          </Text>
          <ViewAllButton
            onPress={handleViewAll}
            accessibilityLabel={`View all ${section.title}`}
          />
        </View>

        <FlatList
          data={subcategories}
          renderItem={({ item }) => (
            <SubcategoryRailCard item={item} onPress={handleSubcategoryPress} />
          )}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subcategoriesList}
          ItemSeparatorComponent={() => (
            <View style={{ width: widthToDp(4.5) }} />
          )}
        />
      </View>
    );
  }

  if (validProducts.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
          {section.title}
        </Text>
        {validProducts.length > 0 && (
          <ViewAllButton
            onPress={handleViewAll}
            accessibilityLabel={`View all ${section.title}`}
          />
        )}
      </View>

      <FlatList
        data={displayedProducts}
        renderItem={renderProductItem}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.productsList}
        ItemSeparatorComponent={() => (
          <View style={{ width: width * (5.42 / 375) }} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: HOME_SECTION_GAP,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(1.6),
  },
  sectionTitle: {
    fontSize: widthToDp(4.4),
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    letterSpacing: 0.2,
    flexShrink: 1,
    paddingRight: widthToDp(2),
  },
  productsList: {
    paddingHorizontal: widthToDp(6.93),
  },
  subcategoriesList: {
    paddingHorizontal: widthToDp(6.93),
    paddingBottom: heightToDp(1.2),
  },
});
