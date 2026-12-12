import { router } from "expo-router";
import React from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import { useColorScheme } from "../hooks/useColorScheme";
import { PromotionSection } from "../hooks/usePromotionSections";
import { useSavedProducts } from "../hooks/useSavedProducts";
import { useUserProfile } from "../hooks/useUserProfile";
import { Product } from "../src/types/products";
import { pushOnce } from "../src/utils/navigateOnce";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";

interface PromotionSectionRowProps {
  section: PromotionSection;
  limit?: number;
}

export default function PromotionSectionRow({
  section,
  limit = 5,
}: PromotionSectionRowProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { isAuthenticated } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();

  // Limit the number of products displayed
  const displayedProducts = section.products.slice(0, limit);

  const renderProductItem = ({
    item,
  }: {
    item: Product | { type: "viewAll" };
  }) => {
    if ("type" in item && item.type === "viewAll") {
      return (
        <TouchableOpacity
          style={[
            styles.viewAllCard,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
            },
          ]}
          onPress={handleViewAll}
          activeOpacity={0.8}
        >
          <View style={styles.viewAllContent}>
            <Text style={[styles.viewAllButtonText, { color: colors.primary }]}>
              View All
            </Text>
            <Text
              style={[styles.viewAllSubtext, { color: colors.secondaryText }]}
            >
              See all {section.title} products
            </Text>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <ProductCard
        product={item as Product}
        isSaved={isProductSaved((item as Product).id)}
        toggleSaveProduct={toggleSaveProduct}
        isAuthenticated={isAuthenticated}
        variant="home"
      />
    );
  };

  const handleViewAll = () => {
    pushOnce(router, {
      pathname: "/SearchResults",
      params: {
        searchQuery: section.title,
        promotionSectionId: section.id,
      },
    });
  };

  // Don't render if no products
  if (displayedProducts.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {}} activeOpacity={0.7}>
          <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
            {section.title}
          </Text>
        </TouchableOpacity>
        {section.products.length > limit && (
          <ViewAllButton
            variant="text"
            onPress={handleViewAll}
            accessibilityLabel={`View all ${section.title}`}
            textStyle={[styles.viewAllText, { color: colors.primary }]}
          />
        )}
      </View>

      {/* Products List */}
      <FlatList
        data={[...displayedProducts, { type: "viewAll" as const }]}
        renderItem={renderProductItem}
        keyExtractor={(item, index) =>
          "type" in item && item.type === "viewAll"
            ? `viewAll-${section.id}`
            : (item as Product).id
        }
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.productsList}
        ItemSeparatorComponent={() => (
          <View style={{ width: widthToDp(4.27) }} />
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
    paddingHorizontal: widthToDp(5.33), // 20px
    marginBottom: heightToDp(1.6),
  },
  sectionTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    letterSpacing: 0.2,
  },
  viewAllText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    letterSpacing: 0.1,
  },
  productsList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(0.5), // ~4px
  },
  viewAllCard: {
    width: widthToDp(42.67), // 160px - same as ProductCard
    height: widthToDp(42.67), // 160px - same as ProductCard image height
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  viewAllContent: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: widthToDp(4), // 15px
  },
  viewAllButtonText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5), // ~4px
  },
  viewAllSubtext: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
});
