import { MerchantProductSkeleton } from "@/components/skeletons";
import { formatCurrency } from "@/constants/functions";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { imagePath } from "../../assets/images/imagepath";
import CustomButton from "../../components/ui/CustomButton";
import { Colors } from "../../constants/Colors";
import supabase from "../../constants/supabase";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { toSupabaseThumbnailUrl } from "../../src/utils/supabaseImage";

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  status: string;
  image_urls: string[];
  category_id: string;
  category_name: string;
  average_rating?: number | string | null;
  review_count?: number | string | null;
  sku?: string;
  subcategory_ids?: string[];
  subcategories?: Array<{
    id: string;
    name: string;
    category_id: string;
  }>;

  // Dynamic fields
  has_sizes?: boolean;
  sizes?: string[];
  has_size_chart?: boolean;
  size_chart_image?: string;
  size_chart_data?: {
    columns: string[];
    rows: Array<Record<string, string>>;
  };
  has_videos?: boolean;
  video_urls?: string[];

  has_colors?: boolean;
  colors?: string[];

  has_dimensions?: boolean;
  dimensions?: {
    length?: string;
    width?: string;
    height?: string;
    unit?: string;
  };

  has_weight?: boolean;
  weight?: number;
  weight_unit?: string;

  has_material?: boolean;
  material?: string;

  has_brand?: boolean;
  brand?: string;

  has_model?: boolean;
  model?: string;

  has_warranty?: boolean;
  warranty_period?: number;
  warranty_description?: string;

  has_specifications?: boolean;
  specifications?: {
    text?: string;
  };

  has_care_instructions?: boolean;
  care_instructions?: string;

  has_ingredients?: boolean;
  ingredients?: string;

  has_expiry_date?: boolean;
  expiry_date?: string;

  has_condition?: boolean;
  condition?: string;
}

export default function MyProductsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Use the user profile hook to get user data
  const { user, userProfile, isAuthenticated, isGuest, hasRealSession } =
    useUserProfile();

  const isMerchant = useMemo(
    () =>
      Boolean(
        hasRealSession &&
          !isGuest &&
          user?.id &&
          user.id !== "guest" &&
          userProfile?.user_type === "merchant",
      ),
    [hasRealSession, isGuest, user?.id, userProfile?.user_type],
  );

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMoreProducts, setHasMoreProducts] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchedPages, setFetchedPages] = useState<Set<number>>(new Set());
  const [hasLoadedProductsOnce, setHasLoadedProductsOnce] = useState(false);
  const ITEMS_PER_PAGE = 10;

  // Redirect before paint so customers/guests never see merchant chrome.
  useLayoutEffect(() => {
    if (!isAuthenticated || isGuest || user?.id === "guest") {
      if (isGuest || user?.id === "guest") {
        router.replace("/(tabs)");
        return;
      }
      if (!isAuthenticated) {
        router.replace("/onboarding/login");
      }
      return;
    }
    if (userProfile && userProfile.user_type !== "merchant") {
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, isGuest, user?.id, userProfile]);

  // Fetch products when user is available
  useEffect(() => {
    if (isMerchant) {
      fetchProducts();
    }
  }, [isMerchant, user]);

  // Search products locally by name or SKU when search query changes
  useEffect(() => {
    if (searchQuery.trim() === "") {
      // When there's no search query, show all fetched products
      setFilteredProducts(products);
      return;
    }

    const query = searchQuery.trim().toLowerCase();

    // Filter locally by product name or SKU
    const filtered = products.filter((product) => {
      const nameMatch = product.name.toLowerCase().includes(query);
      const skuMatch = product.sku && product.sku.toLowerCase().includes(query);
      return nameMatch || skuMatch;
    });

    setFilteredProducts(filtered);
  }, [searchQuery, products]);

  // Track if we've successfully loaded products at least once
  useEffect(() => {
    if (products.length > 0 && !hasLoadedProductsOnce) {
      setHasLoadedProductsOnce(true);
    }
  }, [products.length, hasLoadedProductsOnce]);

  const fetchProducts = async (page = 1, reset = false) => {
    if (!user) return;

    // Check if this page has already been fetched (unless it's a reset)
    if (!reset && fetchedPages.has(page)) {
      console.log(`Page ${page} already fetched, skipping...`);
      return;
    }

    if (reset) {
      setLoading(true);
      setCurrentPage(1);
      setHasMoreProducts(true);
      setFetchedPages(new Set([1]));
    } else {
      setLoadingMore(true);
    }

    try {
      const from = (page - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, error, count } = await supabase
        .from("products")
        .select(
          `
          id,
          name,
          description,
          price,
          quantity,
          status,
          image_urls,
          category_id,
          subcategory_ids,
          sku,
          categories!inner(id, name),
          has_variants,
          variants,
          has_sizes,
          sizes,
          has_size_chart,
          size_chart_image,
          size_chart_data,
          has_videos,
          video_urls,
          has_colors,
          colors,
          has_dimensions,
          dimensions,
          has_weight,
          weight,
          weight_unit,
          has_material,
          material,
          has_brand,
          brand,
          has_model,
          model,
          has_warranty,
          warranty_period,
          warranty_description,
          has_specifications,
          specifications,
          has_care_instructions,
          care_instructions,
          has_ingredients,
          ingredients,
          has_expiry_date,
          expiry_date,
          has_condition,
          condition
        `,
          { count: "exact" },
        )
        .eq("user_id", user.id)
        .neq("status", "deleted")
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        console.error("Error fetching products:", error);
        return;
      }

      // Transform the data to match our Product interface
      const transformedProducts: Product[] =
        data?.map((item) => {
          console.log("Product item:", item);
          console.log("Image URLs for product:", item.name, item.image_urls);
          const averageRatingRaw = (item as any).average_rating;
          const reviewCountRaw = (item as any).review_count;
          return {
            id: item.id,
            name: item.name,
            description: item.description,
            price: item.price,
            quantity: item.quantity,
            status: item.status,
            image_urls: item.image_urls || [],
            category_id: item.category_id,
            subcategory_ids: item.subcategory_ids || [],
            sku: item.sku,
            category_name: (item.categories as any)?.name || "Unknown",

            // New variants structure
            has_variants: item.has_variants,
            variants: item.variants,
            has_size_chart: item.has_size_chart,
            size_chart_image: item.size_chart_image,
            size_chart_data: item.size_chart_data,
            has_videos: item.has_videos,
            video_urls: item.video_urls,

            // Legacy fields for backward compatibility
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
            average_rating:
              averageRatingRaw !== null && averageRatingRaw !== undefined
                ? parseFloat(averageRatingRaw.toString())
                : undefined,
            review_count:
              reviewCountRaw !== null && reviewCountRaw !== undefined
                ? parseInt(reviewCountRaw.toString(), 10)
                : undefined,
          };
        }) || [];

      // Fetch subcategories for products that have them
      const productsWithSubcategories = await Promise.all(
        transformedProducts.map(async (product) => {
          if (product.subcategory_ids && product.subcategory_ids.length > 0) {
            try {
              const { data: subcategoriesData, error: subcategoriesError } =
                await supabase
                  .from("subcategories")
                  .select("id, name, category_id")
                  .in("id", product.subcategory_ids)
                  .neq("status", "deleted");

              if (subcategoriesError) {
                console.error(
                  "Error fetching subcategories for product:",
                  product.id,
                  subcategoriesError,
                );
                return product;
              }

              return {
                ...product,
                subcategories: subcategoriesData || [],
              };
            } catch (error) {
              console.error(
                "Error fetching subcategories for product:",
                product.id,
                error,
              );
              return product;
            }
          }
          return product;
        }),
      );

      console.log("Transformed products:", productsWithSubcategories);

      if (reset) {
        setProducts(productsWithSubcategories);
        setFilteredProducts(productsWithSubcategories);
      } else {
        // Avoid duplicates by filtering out existing products
        setProducts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const newProducts = productsWithSubcategories.filter(
            (p) => !existingIds.has(p.id),
          );
          return [...prev, ...newProducts];
        });
        setFilteredProducts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const newProducts = productsWithSubcategories.filter(
            (p) => !existingIds.has(p.id),
          );
          return [...prev, ...newProducts];
        });
      }

      // Check if there are more products to load
      const totalPages = Math.ceil((count || 0) / ITEMS_PER_PAGE);
      setHasMoreProducts(page < totalPages);
      setCurrentPage(page);

      // Mark this page as fetched
      setFetchedPages((prev) => new Set([...prev, page]));
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchProducts(1, true);
    setRefreshing(false);
  };

  const handleLoadMore = async () => {
    if (!loadingMore && hasMoreProducts && searchQuery.trim() === "") {
      await fetchProducts(currentPage + 1, false);
    }
  };

  const handleAddProduct = () => {
    router.push("/addNewProduct");
  };

  const handleEditProduct = (product: Product) => {
    console.log("product ----->>>>", product);
    // return;
    router.push({
      pathname: "/addNewProduct",
      params: { product: JSON.stringify(product) },
    });
  };

  const handleViewProduct = (product: Product) => {
    router.push({
      pathname: "/productDetail",
      params: { productId: product.id },
    });
  };

  const handleDeleteProduct = async (productId: string) => {
    Alert.alert(
      "Delete Product",
      "Are you sure you want to delete this product? It will be hidden from your list and from customers.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Soft delete: set status to 'deleted' instead of removing the row (images stay in storage)
              const { error: updateError } = await supabase
                .from("products")
                .update({ status: "deleted" })
                .eq("id", productId)
                .eq("user_id", user?.id);

              if (updateError) {
                console.error("Error updating product status:", updateError);
                Alert.alert("Error", "Failed to delete product");
                return;
              }

              // Refresh the products list (deleted products are excluded by fetch)
              fetchProducts();
              Alert.alert("Success", "Product deleted successfully");
            } catch (error) {
              console.error("Error deleting product:", error);
              Alert.alert("Error", "Failed to delete product");
            }
          },
        },
      ],
    );
  };

  const renderProductItem = ({ item }: { item: Product }) => {
    const imageUrl = item.image_urls[0] || "https://via.placeholder.com/100";
    console.log("Rendering product:", item.name, "with image URL:", imageUrl);

    // Check if the URL is valid
    const isValidUrl =
      imageUrl &&
      (imageUrl.startsWith("http://") ||
        imageUrl.startsWith("https://") ||
        imageUrl.startsWith("file://"));

    const finalImageSources = isValidUrl
      ? [
          { uri: toSupabaseThumbnailUrl(imageUrl, { quality: 70 }) },
          { uri: imageUrl },
        ]
      : [{ uri: "https://via.placeholder.com/100" }];

    return (
      <View
        style={[styles.productCard, { backgroundColor: colors.background }]}
      >
        <TouchableOpacity
          onPress={() => handleViewProduct(item)}
          activeOpacity={0.7}
        >
          <View style={styles.productHeader}>
            <Image
              source={finalImageSources}
              style={styles.productImage}
              contentFit="cover"
              onError={(error) => {
                console.error("Image loading error for:", item.name, error);
                console.error("Failed URL:", imageUrl);
              }}
              onLoad={() => {
                console.log("Image loaded successfully for:", item.name);
              }}
            />
            <View style={styles.productInfo}>
              <Text style={[styles.productName, { color: colors.darkText }]}>
                {item.name}
              </Text>
              {item.sku && (
                <Text
                  style={[styles.productSku, { color: colors.secondaryText }]}
                >
                  SKU: {item.sku}
                </Text>
              )}
              <Text
                style={[
                  styles.productCategory,
                  { color: colors.secondaryText },
                ]}
              >
                {item.category_name}
              </Text>
              <Text style={[styles.productPrice, { color: colors.primary }]}>
                {formatCurrency(item.price)}
              </Text>
            </View>
            <View style={styles.productStatus}>
              <Text
                style={[
                  styles.statusText,
                  {
                    color:
                      item.status === "active"
                        ? colors.primary
                        : item.status === "inactive"
                          ? colors.danger
                          : item.status === "waiting_for_admin_approval"
                            ? colors.warning || "#FFA500"
                            : colors.secondaryText,
                  },
                ]}
              >
                {item.status === "waiting_for_admin_approval"
                  ? "Pending Approval"
                  : item.status}
              </Text>
            </View>
          </View>

          <View style={styles.productDetails}>
            <Text
              style={[
                styles.productDescription,
                { color: colors.secondaryText },
              ]}
            >
              {item.description}
            </Text>
            <Text style={[styles.productQuantity, { color: colors.darkText }]}>
              Quantity: {item.quantity}
            </Text>

            {/* Subcategories Display */}
            {item.subcategories && item.subcategories.length > 0 && (
              <View style={styles.subcategoriesContainer}>
                <Text
                  style={[
                    styles.subcategoriesLabel,
                    { color: colors.secondaryText },
                  ]}
                >
                  Subcategories:
                </Text>
                <View style={styles.subcategoriesList}>
                  {item.subcategories.map((subcat) => (
                    <View
                      key={subcat.id}
                      style={[
                        styles.subcategoryChip,
                        { backgroundColor: colors.primary + "20" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subcategoryText,
                          { color: colors.primary },
                        ]}
                      >
                        {subcat.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.productActions}>
          <CustomButton
            title="Edit"
            variant="primary"
            onPress={() => handleEditProduct(item)}
            containerStyle={styles.actionButton}
            disabled={item.status === "waiting_for_admin_approval"}
          />
          <CustomButton
            title="Delete"
            variant="danger"
            onPress={() => handleDeleteProduct(item.id)}
            containerStyle={styles.actionButton}
            disabled={item.status === "waiting_for_admin_approval"}
          />
        </View>
      </View>
    );
  };

  // Never show merchant products UI for customers/guests.
  if (!isMerchant) {
    return null;
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          My Products
        </Text>
        <CustomButton
          title="Add Product"
          variant="primary"
          onPress={handleAddProduct}
          containerStyle={styles.addButton}
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.background,
              borderColor: colors.borderColor,
              color: colors.darkText,
            },
          ]}
          placeholder="Search products by name or SKU..."
          placeholderTextColor={colors.secondaryText}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Products List — merchant skeleton only for confirmed merchants */}
      {isMerchant &&
      !hasLoadedProductsOnce &&
      loading &&
      products.length === 0 ? (
        <View style={styles.skeletonContainer}>
          {[1, 2, 3, 4].map((i) => (
            <MerchantProductSkeleton key={i} />
          ))}
        </View>
      ) : filteredProducts.length > 0 ? (
        <FlatList
          data={filteredProducts}
          renderItem={renderProductItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.productsList}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={searchQuery.trim() === "" ? handleLoadMore : undefined}
          onEndReachedThreshold={searchQuery.trim() === "" ? 0.1 : undefined}
          ListFooterComponent={() => {
            if (loadingMore && searchQuery.trim() === "") {
              return (
                <View style={styles.loadingMoreContainer}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text
                    style={[
                      styles.loadingMoreText,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Loading more products...
                  </Text>
                </View>
              );
            }
            return null;
          }}
        />
      ) : (
        <View style={styles.emptyState}>
          <Image
            source={imagePath.fashionIcon}
            style={styles.emptyStateIcon}
            contentFit="contain"
          />
          <Text style={[styles.emptyStateTitle, { color: colors.darkText }]}>
            No Products Yet
          </Text>
          <Text
            style={[styles.emptyStateText, { color: colors.secondaryText }]}
          >
            Start selling by adding your first product
          </Text>
          <CustomButton
            title="Add Your First Product"
            variant="primary"
            onPress={handleAddProduct}
            containerStyle={styles.emptyStateButton}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  addButton: {
    minWidth: 140,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  skeletonContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  productsList: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  productCard: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.08)",
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.04)",
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
  },
  productName: {
    fontSize: 16,
    fontWeight: "700",
  },
  productSku: {
    marginTop: 2,
    fontSize: 12,
  },
  productCategory: {
    marginTop: 2,
    fontSize: 12,
  },
  productPrice: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "700",
  },
  productStatus: {
    marginLeft: 10,
    alignItems: "flex-end",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  productDetails: {
    marginTop: 10,
  },
  productDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  productQuantity: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
  },
  subcategoriesContainer: {
    marginTop: 10,
  },
  subcategoriesLabel: {
    fontSize: 12,
    marginBottom: 6,
    fontWeight: "600",
  },
  subcategoriesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  subcategoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  subcategoryText: {
    fontSize: 12,
    fontWeight: "600",
  },
  productActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  actionButton: {
    flex: 1,
  },
  loadingMoreContainer: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingMoreText: {
    marginTop: 8,
    fontSize: 12,
  },
  emptyState: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStateIcon: {
    width: 120,
    height: 120,
    marginBottom: 12,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 6,
  },
  emptyStateText: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
  emptyStateButton: {
    marginTop: 14,
    width: "100%",
  },
});
