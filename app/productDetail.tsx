import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { imagePath } from "../assets/images/imagepath";
import ColorSelector from "../components/ColorSelector";
import ProductImageGallery from "../components/ProductImageGallery";
import ReviewSection from "../components/ReviewSection";
import SizeSelector from "../components/SizeSelector";
import { ProductDetailSkeleton } from "../components/skeletons";
import BackButton from "../components/ui/BackButton";
import CustomButton from "../components/ui/CustomButton";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useCart } from "../hooks/useCart";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";

interface ProductDetailProps {
  // Add navigation props if needed
}

import { formatCurrency } from "@/constants/functions";
import { goBackWithinApp } from "@/src/utils/goBackWithinApp";
import { Product } from "../src/types/products";

export default function ProductDetail({}: ProductDetailProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  // Use the user profile hook to get user data
  const { userProfile, isGuest, user, hasRealSession } = useUserProfile();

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

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [isSaved, setIsSaved] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [variantError, setVariantError] = useState("");
  const [variantPrice, setVariantPrice] = useState<number | null>(null);
  const [variantAvailableQty, setVariantAvailableQty] = useState<number>(0);

  // Check if user is a customer
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;

  // Fetch product data
  useEffect(() => {
    const productId = params.productId as string | undefined;
    if (!productId) return;
    fetchProductData(productId);
  }, [params.productId, userProfile?.user_type, userProfile?.is_client]);

  // Reset quantity when variant changes
  useEffect(() => {
    if (selectedVariant && quantity > selectedVariant.quantity) {
      setQuantity(1);
    }
  }, [selectedVariant, quantity]);

  const fetchProductData = async (productId: string) => {
    try {
      setLoading(true);

      // Check if user is customer to filter products without admin_price
      const isCustomer =
        userProfile?.user_type === "customer" ||
        userProfile?.is_client === true;

      // Optimize query: select only needed fields instead of *
      // Also fetch subcategories in the same query if subcategory_ids exist
      let query = supabase
        .from("products")
        .select(
          `
          id,
          name,
          description,
          price,
          admin_price,
          cut_price,
          quantity,
          status,
          image_urls,
          category_id,
          subcategory_ids,
          sku,
          has_variants,
          variants,
          has_size_chart,
          size_chart_image,
          size_chart_data,
          has_videos,
          video_urls,
          has_sizes,
          sizes,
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
          condition,
          categories!inner(id, name)
        `,
        )
        .eq("id", productId);

      // Filter out products without admin_price for customers
      if (isCustomer) {
        query = query.not("admin_price", "is", null);
      }

      const { data, error } = await query.maybeSingle();

      if (error) {
        console.error("Error fetching product:", error);
        Alert.alert(
          "Error",
          "Failed to load product details. Please try again.",
        );
        setLoading(false);
        return;
      }

      // Check if product was found
      if (!data) {
        console.log("Product not found or not available");
        Alert.alert(
          "Product Not Found",
          "This product is not available or has been removed.",
          [
            {
              text: "OK",
              onPress: () => {
                goBackWithinApp();
              },
            },
          ],
        );
        setLoading(false);
        return;
      }

      // Transform the data to match our Product interface
      const transformedProduct: Product = {
        id: data.id,
        name: data.name,
        description: data.description,
        price: data.price,
        admin_price: data.admin_price,
        cut_price: data.cut_price,
        quantity: data.quantity,
        status: data.status,
        image_urls: data.image_urls || [],
        category_id: data.category_id,
        category_name: (data.categories as any)?.name || "Unknown",
        subcategory_ids: data.subcategory_ids || [],
        sku: data.sku,

        // New variants structure
        has_variants: data.has_variants,
        variants: data.variants,
        has_size_chart: data.has_size_chart,
        size_chart_image: data.size_chart_image,
        size_chart_data: data.size_chart_data,
        has_videos: data.has_videos,
        video_urls: data.video_urls,

        // Legacy fields for backward compatibility
        has_sizes: data.has_sizes,
        sizes: data.sizes,
        has_colors: data.has_colors,
        colors: data.colors,

        has_dimensions: data.has_dimensions,
        dimensions: data.dimensions,

        has_weight: data.has_weight,
        weight: data.weight,
        weight_unit: data.weight_unit,

        has_material: data.has_material,
        material: data.material,

        has_brand: data.has_brand,
        brand: data.brand,

        has_model: data.has_model,
        model: data.model,

        has_warranty: data.has_warranty,
        warranty_period: data.warranty_period,
        warranty_description: data.warranty_description,

        has_specifications: data.has_specifications,
        specifications: data.specifications,

        has_care_instructions: data.has_care_instructions,
        care_instructions: data.care_instructions,

        has_ingredients: data.has_ingredients,
        ingredients: data.ingredients,

        has_expiry_date: data.has_expiry_date,
        expiry_date: data.expiry_date,

        has_condition: data.has_condition,
        condition: data.condition,
      };

      let subcategoriesData = null;
      if (data.subcategory_ids && data.subcategory_ids.length > 0) {
        const { data: subcategories, error: subcategoriesError } =
          await supabase
            .from("subcategories")
            .select("id, name, category_id")
            .in("id", data.subcategory_ids)
            .neq("status", "deleted");

        if (!subcategoriesError && subcategories) {
          subcategoriesData = subcategories;
        }
      }

      if (subcategoriesData) {
        transformedProduct.subcategories = subcategoriesData;
      }

      setProduct(transformedProduct);

      // Set default selections if available
      if (transformedProduct.sizes && transformedProduct.sizes.length > 0) {
        setSelectedSize(transformedProduct.sizes[0]);
      }
      if (transformedProduct.colors && transformedProduct.colors.length > 0) {
        setSelectedColor(transformedProduct.colors[0]);
      }

      // Set default variant selection if product has variants
      if (
        transformedProduct.has_variants &&
        transformedProduct.variants &&
        transformedProduct.variants.length > 0
      ) {
        setSelectedVariant(transformedProduct.variants[0]);
        // Set initial quantity based on selected variant
        setQuantity(1);
        // Set selected size and color from variant
        if (transformedProduct.variants[0].size) {
          setSelectedSize(transformedProduct.variants[0].size);
        }
        if (transformedProduct.variants[0].color) {
          setSelectedColor(transformedProduct.variants[0].color);
        }
      } else {
        // Ensure initial quantity doesn't exceed available stock for non-variant products
        if (
          transformedProduct.quantity > 0 &&
          quantity > transformedProduct.quantity
        ) {
          setQuantity(transformedProduct.quantity);
        }
      }
    } catch (error) {
      console.error("Error fetching product data:", error);
    } finally {
      setLoading(false);
    }
  };

  const { addItemToCart } = useCart();

  // Memoize helper functions to prevent unnecessary recalculations
  const getAvailableQuantity = useMemo(() => {
    if (product?.has_variants && selectedVariant) {
      return selectedVariant.quantity;
    }
    return product?.quantity || 0;
  }, [product?.has_variants, product?.quantity, selectedVariant?.quantity]);

  // Memoize variant out of stock check
  const isSelectedVariantOutOfStock = useMemo(() => {
    return (
      product?.has_variants && selectedVariant && selectedVariant.quantity === 0
    );
  }, [product?.has_variants, selectedVariant?.quantity]);

  // Memoize total variant quantity calculation
  const getTotalVariantQuantity = useMemo(() => {
    if (product?.has_variants && product.variants) {
      return product.variants.reduce(
        (total, variant) => total + variant.quantity,
        0,
      );
    }
    return 0;
  }, [product?.has_variants, product?.variants]);

  const averageRating = product?.average_rating ?? 0;
  const reviewCount = product?.review_count ?? 0;

  const handleAddToCart = useCallback(() => {
    if (product) {
      // Check if variant selection is required and selected
      if (product.has_variants && !selectedVariant) {
        setVariantError("Please select a variant before adding to cart");
        return;
      }

      // Clear any previous variant errors
      setVariantError("");

      // Check if we have enough stock
      let availableQuantity = product.quantity;
      if (product.has_variants && selectedVariant) {
        availableQuantity = selectedVariant.quantity;
      }

      if (quantity > availableQuantity) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: "Selected quantity exceeds available stock!",
          position: "top",
        });
        return;
      }

      if (availableQuantity === 0) {
        Toast.show({
          type: "error",
          text1: "Error",
          text2: "This product is out of stock!",
          position: "top",
        });
        return;
      }

      const urgentDeliveryId =
        (Array.isArray(params.urgentDeliveryId)
          ? params.urgentDeliveryId[0]
          : params.urgentDeliveryId) || null;

      const result = addItemToCart(
        product,
        quantity,
        selectedSize,
        selectedColor,
        selectedVariant,
        urgentDeliveryId,
      );
      if (!result.ok) {
        return;
      }
      router.back();
      Toast.show({
        type: "success",
        text1: "Success",
        text2: "Product added to cart!",
        position: "top",
      });
    }
  }, [
    product,
    selectedVariant,
    quantity,
    selectedSize,
    selectedColor,
    addItemToCart,
    params.urgentDeliveryId,
  ]);

  const handleSaveProduct = useCallback(() => {
    setIsSaved((prev) => !prev);
  }, []);

  const handleQuantityChange = useCallback(
    (newQuantity: number) => {
      // Ensure quantity is between 1 and available stock for selected variant
      const maxQuantity = getAvailableQuantity;
      const clampedQuantity = Math.max(1, Math.min(newQuantity, maxQuantity));

      // Show warning if user tries to exceed available stock
      if (newQuantity > maxQuantity && maxQuantity > 0) {
        Toast.show({
          type: "info",
          text1: "Quantity Limit",
          text2: `Only ${maxQuantity} items available for this variant.`,
          position: "top",
        });
      }

      setQuantity(clampedQuantity);
    },
    [getAvailableQuantity],
  );

  const handleShareProduct = useCallback(async () => {
    if (!product) return;

    try {
      // Deep link targets the existing product detail route with productId param
      const productDeepLink = `https://admin.instyle-hub.com/#/deeplink-mobile?productId=${product.id}`;
      const message = `Check out this product on InStyle Hub 🛍️\n\n${product.name}\n\n${productDeepLink}`;

      await Share.share({
        message,
        title: "Share Product",
      });
    } catch (error) {
      console.error("Error sharing product:", error);
    }
  }, [product]);

  const handleBackPress = useCallback(() => {
    goBackWithinApp();
  }, []);

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: colors.darkText }]}>
            Product not found
          </Text>
        </View>
      </View>
    );
  }

  // Convert colors array to format expected by ColorSelector
  const colorOptions =
    product.colors?.map((color) => ({
      name: color.toLowerCase(),
      value: color.toLowerCase(), // You might want to map to actual hex colors
    })) || [];

  // Debug logging for product data
  console.log("Product data for gallery:", {
    image_urls: product.image_urls,
    video_urls: product.video_urls,
    has_videos: product.has_videos,
  });

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <BackButton size="medium" onPress={handleBackPress} />
        <Text style={[styles.topBarTitle, { color: colors.darkText }]}>
          Product Details
        </Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShareProduct}
        >
          <Image
            source={imagePath.shareIcon}
            style={[
              styles.shareIcon,
              {
                tintColor: colors.icon,
              },
            ]}
            resizeMode="contain"
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: isCustomer ? 100 + insets.bottom : 20 + insets.bottom,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Product Image Gallery */}
        <ProductImageGallery
          images={product.image_urls || []}
          videos={product.video_urls || []}
        />

        {/* Product Video Player - Show first video if available */}
        {/* {product.has_videos &&
          product.video_urls &&
          product.video_urls.length > 0 && (
            <View style={styles.videoPlayerContainer}>
              <VideoPlayer
                videoUrl={product.video_urls[0]}
                title="Product Video"
                showControls={true}
                autoPlay={false}
                loop={false}
              />
            </View>
          )} */}

        {/* Product Info Section */}
        <View style={styles.productInfo}>
          <Text style={[styles.productName, { color: colors.darkText }]}>
            {product.name}
          </Text>

          {/* SKU */}
          {product.sku && (
            <Text style={[styles.productSku, { color: colors.secondaryText }]}>
              SKU: {product.sku}
            </Text>
          )}

          {/* Price and Rating */}
          <View style={styles.priceRatingContainer}>
            <View style={styles.priceContainer}>
              <Text style={[styles.price, { color: colors.darkText }]}>
                {formatCurrency(
                  isCustomer &&
                    product.admin_price !== null &&
                    product.admin_price !== undefined
                    ? product.admin_price
                    : product.price,
                )}
              </Text>
              {product.cut_price != null &&
                product.cut_price >
                  (isCustomer &&
                  product.admin_price != null &&
                  product.admin_price !== undefined
                    ? product.admin_price
                    : product.price) && (
                  <Text
                    style={[styles.cutPrice, { color: colors.secondaryText }]}
                  >
                    {formatCurrency(product.cut_price)}
                  </Text>
                )}
            </View>
            <View style={styles.ratingContainer}>
              <Image
                source={imagePath.starCircleIcon}
                style={{
                  width: widthToDp(4.8),
                  height: widthToDp(4.8),
                  resizeMode: "contain",
                }}
              />
              <Text style={[styles.ratingText, { color: colors.darkText }]}>
                {reviewCount === 0 ? "0.0" : Number(averageRating).toFixed(1)}
              </Text>
              <Text
                style={[styles.reviewCount, { color: colors.secondaryText }]}
              >
                ({reviewCount} {reviewCount === 1 ? "Review" : "Reviews"})
              </Text>
            </View>
          </View>

          {/* Stock and Sold Info */}
          <View style={styles.stockInfo}>
            <Text
              style={[
                styles.inStock,
                {
                  color:
                    getAvailableQuantity === 0
                      ? colors.danger
                      : getAvailableQuantity <= 5
                        ? colors.accent
                        : colors.primary,
                },
              ]}
            >
              {getAvailableQuantity === 0
                ? product.has_variants && getTotalVariantQuantity === 0
                  ? "Out of Stock"
                  : "Select Variant"
                : getAvailableQuantity <= 5
                  ? "Low Stock"
                  : "In Stock"}
            </Text>
            <Text style={[styles.soldCount, { color: colors.accent }]}>
              {product.has_variants && selectedVariant
                ? `Available: ${selectedVariant.size || ""} ${
                    selectedVariant.color || ""
                  }`.trim()
                : product.has_variants
                  ? `Total Variants: ${getTotalVariantQuantity}`
                  : `Quantity: ${getAvailableQuantity}`}
            </Text>
          </View>

          {/* Quantity Selector - Only show for customers */}
          {isCustomer && (
            <View style={styles.quantityContainer}>
              <CustomButton
                title={`Quantity: ${quantity} / ${getAvailableQuantity}`}
                variant="outline"
                size="medium"
                containerStyle={styles.quantityButton}
              />
              <TouchableOpacity
                style={[
                  styles.quantityArrow,
                  quantity <= 1 && styles.disabledArrow,
                ]}
                onPress={() => handleQuantityChange(quantity - 1)}
                disabled={quantity <= 1}
              >
                <Image
                  source={imagePath.backButton}
                  style={[
                    styles.arrowIcon,
                    {
                      tintColor: quantity <= 1 ? colors.lightGray : colors.icon,
                    },
                  ]}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.quantityArrow,
                  quantity >= getAvailableQuantity && styles.disabledArrow,
                ]}
                onPress={() => handleQuantityChange(quantity + 1)}
                disabled={quantity >= getAvailableQuantity}
              >
                <Image
                  source={imagePath.backButton}
                  style={[
                    styles.arrowIcon,
                    {
                      tintColor:
                        quantity >= getAvailableQuantity
                          ? colors.lightGray
                          : colors.icon,
                      transform: [{ rotate: "180deg" }],
                    },
                  ]}
                />
              </TouchableOpacity>
            </View>
          )}

          {/* Divider */}
          <View
            style={[styles.divider, { backgroundColor: colors.lightGray }]}
          />

          {/* Variants Selection - Show if product has variants */}
          {product.has_variants &&
            product.variants &&
            product.variants.length > 0 && (
              <View style={styles.selectionContainer}>
                <Text
                  style={[styles.variantsTitle, { color: colors.darkText }]}
                >
                  Select Variant
                </Text>
                {variantError ? (
                  <Text style={[styles.errorText, { color: colors.error }]}>
                    {variantError}
                  </Text>
                ) : product.has_variants && !selectedVariant ? (
                  <Text
                    style={[
                      styles.variantHint,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Please select a variant to continue
                  </Text>
                ) : null}
                <View style={styles.variantsList}>
                  {product.variants.map((variant, index) => (
                    <TouchableOpacity
                      key={variant.id || index}
                      style={[
                        styles.variantItem,
                        {
                          backgroundColor:
                            variant.quantity === 0
                              ? colors.lightGray
                              : selectedVariant?.id === variant.id
                                ? colors.primary + "40"
                                : colors.primary + "20",
                          borderColor:
                            variant.quantity === 0
                              ? colors.lightGray
                              : selectedVariant?.id === variant.id
                                ? colors.primary
                                : colors.primary + "60",
                          borderWidth:
                            selectedVariant?.id === variant.id ? 2 : 1,
                          opacity: variant.quantity === 0 ? 0.6 : 1,
                        },
                      ]}
                      onPress={() => {
                        console.log("variantsjksjksjs", variant);
                        if (variant.quantity === 0) return; // Don't allow selection of out-of-stock variants
                        setSelectedVariant(variant);
                        setVariantError("");
                        // Update selected size and color from variant
                        if (variant.size) {
                          setSelectedSize(variant.size);
                        }
                        if (variant.color) {
                          setSelectedColor(variant.color);
                        }
                        // Reset quantity to 1 when variant changes
                        setQuantity(1);
                      }}
                    >
                      <Text
                        style={[
                          styles.variantText,
                          {
                            color:
                              variant.quantity === 0
                                ? colors.lightGray
                                : selectedVariant?.id === variant.id
                                  ? colors.primary
                                  : colors.primary + "80",
                            fontWeight:
                              selectedVariant?.id === variant.id
                                ? "600"
                                : "500",
                          },
                        ]}
                      >
                        {variant.size && variant.color
                          ? `${variant.size} - ${variant.color}`
                          : variant.size || variant.color || "Variant"}
                      </Text>
                      <Text
                        style={[
                          styles.variantQuantity,
                          {
                            color:
                              variant.quantity === 0
                                ? colors.danger
                                : colors.secondaryText,
                          },
                        ]}
                      >
                        {variant.quantity === 0
                          ? "Out of Stock"
                          : `Qty: ${variant.quantity}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

          {/* Legacy Size and Color Selection - Fallback for old data */}
          {!product.has_variants &&
            (product.has_sizes || product.has_colors) && (
              <View style={styles.selectionContainer}>
                {product.has_sizes && product.sizes && (
                  <SizeSelector
                    sizes={product.sizes}
                    selectedSize={selectedSize}
                    onSizeSelect={setSelectedSize}
                  />
                )}
                {product.has_colors && product.colors && (
                  <ColorSelector
                    colors={colorOptions}
                    selectedColor={selectedColor}
                    onColorSelect={setSelectedColor}
                    productVariants={product.variants || []}
                    currentSize={selectedSize}
                    currentCondition={""}
                    setVariantPrice={(price: number) => setVariantPrice(price)}
                    setVariantQuantity={(quantity: number) =>
                      setVariantAvailableQty(quantity)
                    }
                  />
                )}
              </View>
            )}

          {/* Product Details Section */}
          <View style={styles.descriptionContainer}>
            <Text style={[styles.descriptionTitle, { color: colors.darkText }]}>
              Product Details
            </Text>
            <Text
              style={[styles.descriptionText, { color: colors.secondaryText }]}
            >
              {product.description}
            </Text>
          </View>

          {/* Dynamic Product Attributes */}
          <View style={styles.attributesContainer}>
            {/* Brand */}
            {product.has_brand && product.brand && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Brand:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.brand}
                </Text>
              </View>
            )}

            {/* Model */}
            {product.has_model && product.model && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Model:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.model}
                </Text>
              </View>
            )}

            {/* Material */}
            {product.has_material && product.material && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Material:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.material}
                </Text>
              </View>
            )}

            {/* Dimensions */}
            {product.has_dimensions && product.dimensions && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Dimensions:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.dimensions.length} × {product.dimensions.width} ×{" "}
                  {product.dimensions.height} {product.dimensions.unit}
                </Text>
              </View>
            )}

            {/* Weight */}
            {product.has_weight && product.weight && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Weight:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.weight} {product.weight_unit}
                </Text>
              </View>
            )}

            {/* Condition */}
            {product.has_condition && product.condition && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Condition:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.condition.charAt(0).toUpperCase() +
                    product.condition.slice(1)}
                </Text>
              </View>
            )}

            {/* Expiry Date */}
            {product.has_expiry_date && product.expiry_date && (
              <View style={styles.attributeItem}>
                <Text
                  style={[styles.attributeLabel, { color: colors.darkText }]}
                >
                  Expiry Date:
                </Text>
                <Text
                  style={[
                    styles.attributeValue,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.expiry_date}
                </Text>
              </View>
            )}
          </View>

          {/* Specifications */}
          {product.has_specifications && product.specifications?.text && (
            <View style={styles.specificationsContainer}>
              <Text
                style={[styles.specificationsTitle, { color: colors.darkText }]}
              >
                Returnable / Non-Returnable
              </Text>
              <Text
                style={[
                  styles.specificationsText,
                  { color: colors.secondaryText },
                ]}
              >
                {product.specifications.text}
              </Text>
            </View>
          )}

          {/* Care Instructions */}
          {product.has_care_instructions && product.care_instructions && (
            <View style={styles.careInstructionsContainer}>
              <Text
                style={[
                  styles.careInstructionsTitle,
                  { color: colors.darkText },
                ]}
              >
                Care Instructions
              </Text>
              <Text
                style={[
                  styles.careInstructionsText,
                  { color: colors.secondaryText },
                ]}
              >
                {product.care_instructions}
              </Text>
            </View>
          )}

          {/* Ingredients */}
          {product.has_ingredients && product.ingredients && (
            <View style={styles.ingredientsContainer}>
              <Text
                style={[styles.ingredientsTitle, { color: colors.darkText }]}
              >
                Ingredients
              </Text>
              <Text
                style={[
                  styles.ingredientsText,
                  { color: colors.secondaryText },
                ]}
              >
                {product.ingredients}
              </Text>
            </View>
          )}

          {/* Warranty */}
          {product.has_warranty && product.warranty_period && (
            <View style={styles.warrantyContainer}>
              <Text style={[styles.warrantyTitle, { color: colors.darkText }]}>
                Warranty
              </Text>
              <Text
                style={[styles.warrantyText, { color: colors.secondaryText }]}
              >
                {product.warranty_period} months
              </Text>
              {product.warranty_description && (
                <Text
                  style={[
                    styles.warrantyDescription,
                    { color: colors.secondaryText },
                  ]}
                >
                  {product.warranty_description}
                </Text>
              )}
            </View>
          )}

          {/* Size Chart */}
          {product.has_size_chart && (
            <View style={styles.sizeChartContainer}>
              <Text style={[styles.sizeChartTitle, { color: colors.darkText }]}>
                Size Chart
              </Text>
              {product.size_chart_data &&
              product.size_chart_data.columns &&
              product.size_chart_data.rows &&
              product.size_chart_data.rows.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                  <View style={styles.sizeChartTable}>
                    {/* Header Row */}
                    <View
                      style={[styles.sizeChartRow, styles.sizeChartHeaderRow]}
                    >
                      {product.size_chart_data.columns.map((column, index) => (
                        <View
                          key={index}
                          style={[
                            styles.sizeChartCell,
                            styles.sizeChartHeaderCell,
                            { backgroundColor: colors.primary + "20" },
                          ]}
                        >
                          <Text
                            style={[
                              styles.sizeChartHeaderText,
                              { color: colors.primary },
                            ]}
                            numberOfLines={1}
                          >
                            {column}
                          </Text>
                        </View>
                      ))}
                    </View>
                    {/* Data Rows */}
                    {product.size_chart_data.rows.map((row, rowIndex) => (
                      <View
                        key={rowIndex}
                        style={[
                          styles.sizeChartRow,
                          { borderColor: colors.borderColor },
                        ]}
                      >
                        {(product.size_chart_data?.columns || []).map(
                          (column, colIndex) => (
                            <View
                              key={colIndex}
                              style={[
                                styles.sizeChartCell,
                                { borderColor: colors.borderColor },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.sizeChartCellText,
                                  { color: colors.darkText },
                                ]}
                                numberOfLines={1}
                              >
                                {row[column] || "-"}
                              </Text>
                            </View>
                          ),
                        )}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              ) : product.size_chart_image ? (
                // Fallback to image if data doesn't exist (backward compatibility)
                <Image
                  source={{ uri: product.size_chart_image }}
                  style={styles.sizeChartImage}
                  resizeMode="contain"
                />
              ) : (
                <Text
                  style={[
                    styles.noSizeChartText,
                    { color: colors.secondaryText },
                  ]}
                >
                  No size chart available
                </Text>
              )}
            </View>
          )}

          {/* Product Videos */}
          {/* {product.has_videos &&
            product.video_urls &&
            product.video_urls.length > 0 && (
              <View style={styles.videosContainer}>
                <Text style={[styles.videosTitle, { color: colors.darkText }]}>
                  Product Videos
                </Text>
                {product.video_urls.map((videoUrl, index) => (
                  <VideoPlayer
                    key={index}
                    videoUrl={videoUrl}
                    title={`Product Video ${index + 1}`}
                    showControls={true}
                    autoPlay={false}
                    loop={false}
                    style={styles.videoPlayer}
                  />
                ))}
              </View>
            )} */}

          {/* Subcategories */}
          {product.subcategories && product.subcategories.length > 0 && (
            <View style={styles.subcategoriesContainer}>
              <Text
                style={[styles.subcategoriesTitle, { color: colors.darkText }]}
              >
                Categories
              </Text>
              <View style={styles.subcategoriesList}>
                {product.subcategories.map((subcat) => (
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

          {/* Reviews Section */}
          {product?.id && <ReviewSection productId={product.id} />}
        </View>
      </ScrollView>

      {/* Bottom Action Buttons - Only show for customers */}
      {isCustomer && (
        <View
          style={[
            styles.bottomContainer,
            {
              backgroundColor: colors.background,
              paddingBottom: insets.bottom,
            },
          ]}
        >
          <CustomButton
            title={
              getAvailableQuantity === 0 &&
              product.has_variants &&
              getTotalVariantQuantity === 0
                ? "Out of Stock"
                : product.has_variants && !selectedVariant
                  ? "Select Variant"
                  : isSelectedVariantOutOfStock
                    ? "Out of Stock"
                    : "Add to Cart"
            }
            variant={
              product?.quantity === 0 ||
              (product.has_variants && !selectedVariant)
                ? "outline"
                : "primary"
            }
            size="large"
            onPress={handleAddToCart}
            containerStyle={styles.addToCartButton}
            disabled={
              getAvailableQuantity === 0 ||
              (product.has_variants && !selectedVariant) ||
              isSelectedVariantOutOfStock
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(1.5), // 12px
    // height: heightToDp(6.5), // 52px
  },
  topBarTitle: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    flex: 1,
    textAlign: "center",
  },
  shareButton: {
    width: widthToDp(6), // 24px
    height: widthToDp(6), // 24px
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  shareIcon: {
    width: widthToDp(5.5), // 14px
    height: widthToDp(5.5), // 14px
  },
  saveButton: {
    width: widthToDp(6), // 24px
    height: widthToDp(6), // 24px
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  saveIcon: {
    width: widthToDp(3), // 12px
    height: widthToDp(3), // 12px
  },
  scrollView: {
    flex: 1,
  },
  videoPlayerContainer: {
    paddingHorizontal: widthToDp(5.33), // 20px
    marginBottom: heightToDp(2), // 16px
  },
  productInfo: {
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  productName: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 27,
    marginBottom: heightToDp(0.5), // 4px
  },
  productSku: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  priceRatingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: heightToDp(1.5), // 12px
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2),
  },
  price: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  cutPrice: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    textDecorationLine: "line-through",
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.07), // 4px
  },
  ratingText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  reviewCount: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  stockInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: heightToDp(1.5), // 12px
  },
  inStock: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  soldCount: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.67), // 10px
    marginBottom: heightToDp(2), // 16px
  },
  quantityButton: {
    flex: 1,
  },
  quantityArrow: {
    width: widthToDp(6), // 24px
    height: widthToDp(6), // 24px
    alignItems: "center",
    justifyContent: "center",
  },
  arrowIcon: {
    width: widthToDp(3), // 12px
    height: widthToDp(3), // 12px
  },
  disabledArrow: {
    opacity: 0.5,
  },
  divider: {
    height: 1,
    marginVertical: heightToDp(2), // 16px
  },
  selectionContainer: {
    // gap: heightToDp(6), // 48px
    marginBottom: heightToDp(2), // 16px
  },
  sizeChartContainer: {
    marginTop: heightToDp(1.5), // 12px
    marginBottom: heightToDp(2), // 16px
  },
  sizeChartTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  sizeChartImage: {
    width: "100%",
    height: widthToDp(80), // 300px
    borderRadius: 8,
  },
  sizeChartTable: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    overflow: "hidden",
    marginTop: heightToDp(1),
  },
  sizeChartRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  sizeChartHeaderRow: {
    backgroundColor: "#F5F5F5",
  },
  sizeChartCell: {
    minWidth: widthToDp(20),
    padding: widthToDp(2.67),
    borderRightWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  sizeChartHeaderCell: {
    paddingVertical: heightToDp(1),
  },
  sizeChartHeaderText: {
    fontSize: widthToDp(3.73),
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  sizeChartCellText: {
    fontSize: widthToDp(3.47),
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  noSizeChartText: {
    fontSize: widthToDp(3.73),
    fontFamily: "Poppins",
    textAlign: "center",
    marginTop: heightToDp(1),
    fontStyle: "italic",
  },
  videosContainer: {
    marginTop: heightToDp(1.5), // 12px
    marginBottom: heightToDp(2), // 16px
  },
  videosTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  videoItem: {
    marginBottom: heightToDp(1), // 8px
    padding: widthToDp(2.67), // 10px
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
  videoLabel: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: widthToDp(0.53), // 2px
  },
  videoUrl: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  videoPlayer: {
    marginBottom: heightToDp(1.5), // 12px
  },
  descriptionContainer: {
    marginBottom: heightToDp(3), // 24px
  },
  descriptionTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  descriptionText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  bottomContainer: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
    borderTopWidth: 1,
    borderTopColor: "#E0E0E5",
  },
  addToCartButton: {
    width: "100%",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: heightToDp(2),
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontSize: widthToDp(4.8),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  attributesContainer: {
    // marginTop: heightToDp(3), // 24px
    // paddingHorizontal: widthToDp(5.33), // 20px
  },
  attributeItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1), // 8px
  },
  attributeLabel: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  attributeValue: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
  },
  specificationsContainer: {
    marginTop: heightToDp(3), // 24px
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  specificationsTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  specificationsText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  careInstructionsContainer: {
    marginTop: heightToDp(1.5), // 24px
    // paddingHorizontal: widthToDp(5.33), // 20px
  },
  careInstructionsTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  careInstructionsText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  ingredientsContainer: {
    marginTop: heightToDp(1.5), // 24px
    // paddingHorizontal: widthToDp(5.33), // 20px
  },
  ingredientsTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  ingredientsText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  warrantyContainer: {
    marginTop: heightToDp(3), // 24px
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  warrantyTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  warrantyText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  warrantyDescription: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 22,
    letterSpacing: 0.2,
  },
  subcategoriesContainer: {
    marginTop: heightToDp(1.5), // 24px
    marginBottom: heightToDp(2.5), // 24px
    // paddingHorizontal: widthToDp(5.33), // 20px
  },
  subcategoriesTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  subcategoriesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(1.07), // 4px
  },
  subcategoryChip: {
    paddingHorizontal: widthToDp(2.67), // 10px
    paddingVertical: heightToDp(0.75), // 6px
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E5",
  },
  subcategoryText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  // Variant styles
  variantsTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // 8px
  },
  variantsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: widthToDp(1.07), // 4px
  },
  variantItem: {
    paddingHorizontal: widthToDp(2.67), // 10px
    paddingVertical: heightToDp(0.75), // 6px
    borderRadius: 12,
    borderWidth: 1,
    minWidth: widthToDp(20), // 75px
  },
  variantText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  variantQuantity: {
    fontSize: widthToDp(2.67), // 10px
    fontWeight: "400",
    fontFamily: "Poppins",
    textAlign: "center",
    marginTop: heightToDp(0.25), // 2px
  },
  variantHint: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: heightToDp(1), // 8px
  },
});
