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
import { Product } from "../src/types/products";
import { pushOnce } from "../src/utils/navigateOnce";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";

interface HomepageUrgentSectionProps {
  section: HomepageSection;
  limit?: number;
}

export default function HomepageUrgentSection({
  section,
  limit = 4,
}: HomepageUrgentSectionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { isAuthenticated } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();

  // Filter out invalid products (products without required fields or invalid IDs)
  const validProducts = section.products.filter(
    (product) =>
      product &&
      product.id &&
      product.name &&
      product.status === "active"
  );

  // Limit the number of products displayed
  const displayedProducts = validProducts.slice(0, limit);

  const planId = section.urgent_delivery_id || section.id;

  const renderProductItem = ({ item }: { item: Product }) => {
    return (
      <ProductCard
        product={item}
        isSaved={isProductSaved(item.id)}
        toggleSaveProduct={toggleSaveProduct}
        isAuthenticated={isAuthenticated}
        variant="home"
        urgentDeliveryId={planId}
      />
    );
  };

  const handleViewAll = () => {
    pushOnce(router, {
      pathname: "/(tabs)/urgent",
      params: {
        homepageSectionId: planId,
        searchQuery: section.title,
        urgentDelivery: "1",
      },
    });
  };

  // Don't render if no valid products
  if (validProducts.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Section Header */}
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

      {/* Products List */}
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
    fontSize: widthToDp(3.8), // 18px
    fontWeight: "700",
    fontFamily: "SF Pro Display",
    letterSpacing: 0.2,
  },
  productsList: {
    paddingHorizontal: widthToDp(6.93),
    paddingBottom: heightToDp(1.2),
  },
});

