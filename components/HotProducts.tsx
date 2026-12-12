import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { usePromotedProducts } from "../hooks/usePromotedProducts";
import { useSavedProducts } from "../hooks/useSavedProducts";
import ProductCard from "./ProductCard";

interface HotProductsProps {
  isAuthenticated: boolean;
}

export default function HotProducts({ isAuthenticated }: HotProductsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { promotedProducts, loading } = usePromotedProducts();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();

  const renderProductItem = ({ item }: { item: any }) => (
      <ProductCard
        product={item.product}
        isSaved={isProductSaved(item.product?.id)}
        toggleSaveProduct={toggleSaveProduct}
        isAuthenticated={isAuthenticated}
        variant="home"
      />
  );

  // Don't show section if no promoted products or still loading
  if (loading || promotedProducts.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.darkText }]}>
        🔥 Hot Products
      </Text>
      <FlatList
        data={promotedProducts}
        renderItem={renderProductItem}
        keyExtractor={(item) => item.id}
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
    marginBottom: heightToDp(2),
  },
  title: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginBottom: heightToDp(1.5),
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  productsList: {
    paddingHorizontal: widthToDp(5.33), // 20px
  },
});
