import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useSavedProducts } from "../hooks/useSavedProducts";
import { useUserProfile } from "../hooks/useUserProfile";
import { Product } from "../src/types/products";
import { pushOnce } from "../src/utils/navigateOnce";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";

interface CategoryProductRowProps {
  category: {
    id: string;
    name: string;
  };
  limit?: number;
}

export default function CategoryProductRow({
  category,
  limit = 5,
}: CategoryProductRowProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { isAuthenticated, userProfile } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategoryProducts = async () => {
      try {
        setLoading(true);
        const isCustomer = userProfile?.user_type === "customer" || userProfile?.is_client === true;

        let query = supabase
          .from("products")
          .select(
            `
            *,
            categories!inner(id, name)
          `
          )
          .eq("status", "active")
          .eq("category_id", category.id);

        // Filter out products without admin_price for customers
        if (isCustomer) {
          query = query.not("admin_price", "is", null);
        }

        const { data, error } = await query
          .order("created_at", { ascending: false })
          .limit(limit);

        if (error) {
          console.error(
            `Error fetching products for category ${category.name}:`,
            error
          );
          setProducts([]);
          return;
        }

        // Transform the data to match our Product interface
        const transformedProducts: Product[] =
          data?.map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            price: item.price,
            admin_price: item.admin_price,
            quantity: item.quantity,
            status: item.status,
            image_urls: item.image_urls || [],
            category_id: item.category_id,
            category_name: (item.categories as any)?.name || "Unknown",
            user_id: item.user_id,
            created_at: item.created_at,
            updated_at: item.updated_at,
            subcategory_ids: item.subcategory_ids || [],
            has_variants: item.has_variants,
            variants: item.variants,
            size_chart_image: item.size_chart_image,
            has_sizes: item.has_sizes,
            sizes: item.sizes,
            has_colors: item.has_colors,
            colors: item.colors,
            has_dimensions: item.has_dimensions,
            dimensions: item.dimensions,
            has_weight: item.has_weight,
            weight: item.weight,
            weight_unit: item.weight_unit,
            has_material: item.has_material,
            material: item.material,
            has_brand: item.has_brand,
            brand: item.brand,
            has_model: item.has_model,
            model: item.model,
            has_warranty: item.has_warranty,
            warranty_period: item.warranty_period,
            warranty_description: item.warranty_description,
            has_specifications: item.has_specifications,
            specifications: item.specifications,
            has_care_instructions: item.has_care_instructions,
            care_instructions: item.care_instructions,
            has_ingredients: item.has_ingredients,
            ingredients: item.ingredients,
            has_expiry_date: item.has_expiry_date,
            expiry_date: item.expiry_date,
            has_condition: item.has_condition,
            condition: item.condition,
          })) || [];

        setProducts(transformedProducts);
      } catch (error) {
        console.error(
          `Error fetching products for category ${category.name}:`,
          error
        );
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryProducts();
  }, [category.id, limit, userProfile]);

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
              See all {category.name} products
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
        categoryId: category.id,
        searchQuery: category.name,
      },
    });
  };

  const handleCategoryPress = (name: string) => {
    pushOnce(router, {
      pathname: "/SearchResults",
      params: {
        categoryId: category.id,
        searchQuery: name,
      },
    });
  };

  // Don't render if no products
  if (!loading && products.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Category Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {}} activeOpacity={0.7}>
          <Text style={[styles.categoryTitle, { color: colors.darkText }]}>
            {category.name}
          </Text>
        </TouchableOpacity>
        {products.length > 0 && (
          <ViewAllButton
            variant="text"
            onPress={handleViewAll}
            accessibilityLabel={`View all ${category.name}`}
            textStyle={[styles.viewAllText, { color: colors.primary }]}
          />
        )}
      </View>

      {/* Products List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={[...products, { type: "viewAll" as const }]}
          renderItem={renderProductItem}
          keyExtractor={(item, index) =>
            "type" in item && item.type === "viewAll"
              ? `viewAll-${category.id}`
              : (item as Product).id
          }
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productsList}
          ItemSeparatorComponent={() => (
            <View style={{ width: widthToDp(4.27) }} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: heightToDp(3.5), // ~28px
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    marginBottom: heightToDp(1.5), // ~12px
    marginTop: heightToDp(1), // ~8px
  },
  categoryTitle: {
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
  loadingContainer: {
    paddingVertical: heightToDp(3), // ~24px
    alignItems: "center",
    minHeight: heightToDp(20), // Minimum height for loading state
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
