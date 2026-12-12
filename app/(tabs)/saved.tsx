import { imagePath } from "@/assets/images/imagepath";
import ProductCard from "@/components/ProductCard";
import { ProductCardSkeleton } from "@/components/skeletons";
import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useSavedProducts } from "@/hooks/useSavedProducts";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUserProfile } from "../../hooks/useUserProfile";
import { fetchProductsByIds } from "../../src/actions/productsActions";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

export default function SavedScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();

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
  const {
    savedProductIds,
    savedProductsLoading,
    refreshSavedProducts,
    toggleSaveProduct,
  } = useSavedProducts();

  const [loading, setLoading] = useState(true);
  const [fetchedProducts, setFetchedProducts] = useState<any[]>([]);

  // Access global products so we can reuse them if they've already been loaded
  const globalProducts = useAppSelector((state) => state.products.products);

  // Memoize filtered products from global store
  const filteredFromGlobal = useMemo(() => {
    if (!globalProducts || globalProducts.length === 0 || savedProductIds.length === 0) {
      return [];
    }
    return globalProducts.filter((product: any) =>
      savedProductIds.includes(product.id)
    );
  }, [globalProducts, savedProductIds]);

  // Fetch saved products data only when needed
  useEffect(() => {
    const fetchSavedProductsData = async () => {
      if (savedProductIds.length === 0) {
        setFetchedProducts([]);
        setLoading(false);
        return;
      }

      if (!isAuthenticated) {
        setLoading(false);
        return;
      }

      // Check if we need to fetch (not all IDs are in globalProducts)
      const missingIds = savedProductIds.filter(
        (id) => !globalProducts.some((p: any) => p.id === id)
      );

      if (missingIds.length > 0) {
        setLoading(true);
        try {
          // Fetch only the missing products
          const result = await dispatch(
            fetchProductsByIds(missingIds)
          ).unwrap();
          setFetchedProducts(result);
        } catch (error) {
          console.error("Failed to fetch saved products:", error);
          setFetchedProducts([]);
        } finally {
          setLoading(false);
        }
      } else {
        // All products are in global store, clear fetched products
        setFetchedProducts([]);
        setLoading(false);
      }
    };

    fetchSavedProductsData();
  }, [savedProductIds, isAuthenticated, globalProducts, dispatch]);

  // Combine filtered global products with fetched products
  const savedProducts = useMemo(() => {
    // Combine both sources, avoiding duplicates
    const allProducts = [...filteredFromGlobal];
    fetchedProducts.forEach((product) => {
      if (!allProducts.some((p) => p.id === product.id)) {
        allProducts.push(product);
      }
    });
    return allProducts;
  }, [filteredFromGlobal, fetchedProducts]);

  const handleBackPress = useCallback(() => {
    if (isMerchant) {
      router.replace("/(tabs)/dashboard");
    } else {
      router.replace("/(tabs)");
    }
  }, [isMerchant]);

  const handleNotificationPress = useCallback(() => {
    router.push("/notifications");
  }, []);

  const handleRefresh = useCallback(() => {
    refreshSavedProducts();
  }, [refreshSavedProducts]);

  const renderProductItem = useCallback(({ item, index }: { item: any; index: number }) => (
    <View style={styles.productItem}>
      <ProductCard
        product={item}
        isSaved={true}
        toggleSaveProduct={toggleSaveProduct}
        isAuthenticated={isAuthenticated}
        variant="grid"
      />
    </View>
  ), [toggleSaveProduct, isAuthenticated]);

  const renderEmptyState = useCallback(() => (
    <View style={styles.emptyState}>
      <Text style={[styles.emptyStateTitle, { color: colors.darkText }]}>
        No Saved Items
      </Text>
      <Text
        style={[styles.emptyStateSubtitle, { color: colors.secondaryText }]}
      >
        Start saving products you love by tapping the heart icon
      </Text>
      <CustomButton
        title="Browse Products"
        onPress={() => router.push("/(tabs)")}
        variant="primary"
      />
    </View>
  ), [colors.darkText, colors.secondaryText]);

  if (!isAuthenticated) {
    return null; // Will redirect to login
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View style={styles.header}>
        <BackButton onPress={handleBackPress} />
        <Text style={[styles.title, { color: colors.darkText }]}>
          Saved Items
        </Text>
        <TouchableOpacity
          style={styles.notificationButton}
          onPress={handleNotificationPress}
        >
          <Image
            source={imagePath.notificationIcon}
            style={styles.notificationIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>
      </View>

      {/* Results Count */}
      <View style={styles.resultsCount}>
        <Text style={[styles.resultsText, { color: colors.secondaryText }]}>
          {savedProducts.length} Items
        </Text>
      </View>

      {/* Product Grid */}
      {loading ? (
        <View style={styles.skeletonGrid}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.productItem}>
              <ProductCardSkeleton />
            </View>
          ))}
        </View>
      ) : savedProducts.length > 0 ? (
        <FlatList
          data={savedProducts}
          renderItem={renderProductItem}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.productRow}
          contentContainerStyle={styles.productList}
          showsVerticalScrollIndicator={false}
          refreshing={savedProductsLoading}
          onRefresh={handleRefresh}
        />
      ) : (
        renderEmptyState()
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // marginTop: heightToDp(2),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    // paddingVertical: heightToDp(2), // 16px
    marginTop: heightToDp(1), // 8px
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4), // 24px
    // lineHeight: widthToDp(9.6), // 36px (1.5em)
    flex: 1,
    textAlign: "center",
  },
  notificationButton: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
    justifyContent: "center",
    alignItems: "center",
  },
  notificationIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  resultsCount: {
    paddingHorizontal: widthToDp(5.33), // 20px
    marginBottom: heightToDp(2), // 16px
  },
  resultsText: {
    fontFamily: "Poppins",
    fontWeight: "500",
    fontSize: widthToDp(4.8), // 18px
    // lineHeight: 27, // 1.5em
    letterSpacing: 0.2, // 1.11%
    textAlign: "center",
  },
  productList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // 32px
  },
  productRow: {
    justifyContent: "space-between",
    marginBottom: heightToDp(4), // 32px
  },
  productItem: {
    width: widthToDp(42.67), // 160px
  },
  skeletonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5.33),
    paddingBottom: heightToDp(4),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  loadingText: {
    fontFamily: "Poppins",
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "500",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(10),
  },
  emptyStateTitle: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4), // 24px
    // lineHeight: widthToDp(9.6), // 36px (1.5em)
    marginBottom: heightToDp(1), // 8px
  },
  emptyStateSubtitle: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: widthToDp(4.8), // 18px
    // lineHeight: 27, // 1.5em
    marginBottom: heightToDp(3), // 24px
    textAlign: "center",
  },
  browseButton: {
    width: widthToDp(80), // 300px
    height: heightToDp(10), // 40px
    borderRadius: widthToDp(5), // 20px
    justifyContent: "center",
    alignItems: "center",
    marginTop: heightToDp(2), // 16px
  },
  browseButtonText: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(5.33), // 20px
    // lineHeight: widthToDp(7.2), // 27px (1.35em)
  },
});
