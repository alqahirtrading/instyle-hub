import { formatCurrency } from "@/constants/functions";

import ProductVariantModal, {
  ProductVariantOption,
} from "@/components/ProductVariantModal";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  GestureResponderEvent,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { Colors } from "../constants/Colors";
import { heightToDp, width, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useColorScheme } from "../hooks/useColorScheme";
import { useUserProfile } from "../hooks/useUserProfile";
import {
  addToCart,
  decrementQuantity,
  removeFromCart,
  showUrgentLockNotice,
  syncQuickAddDetails,
} from "../src/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { store } from "../src/store/store";
import { Product } from "../src/types/products";
import { normalizeProductImageUrls } from "../src/utils/productImageUrls";
import { toSupabaseThumbnailUrl } from "../src/utils/supabaseImage";

const HOME_CARD_WIDTH = width * (156 / 375);
const HOME_TEXT_SCALE = 1.28;
/** Olive accent from product-card reference (add button, badges, star). */
const CARD_ACCENT = "#5C843C";
const CARD_ACCENT_SOFT = "#E8F2DE";
const CARD_RADIUS = 16;

function normalizeVariants(raw: unknown): ProductVariantOption[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter(Boolean) as ProductVariantOption[];
  }
  if (typeof raw === "string") {
    try {
      return normalizeVariants(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  if (typeof raw === "object") {
    return Object.values(raw as Record<string, ProductVariantOption>).filter(
      Boolean,
    );
  }
  return [];
}

function productNeedsVariantPicker(item: {
  has_variants?: boolean;
  variants?: ProductVariantOption[];
}) {
  return (
    item.has_variants === true && normalizeVariants(item.variants).length > 0
  );
}

async function fetchProductVariantFields(productId: string) {
  const { data, error } = await supabase
    .from("products")
    .select("has_variants, variants, quantity")
    .eq("id", productId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    has_variants: data.has_variants as boolean | undefined,
    variants: normalizeVariants(data.variants),
    quantity:
      data.quantity === null || data.quantity === undefined
        ? undefined
        : Number(data.quantity),
  };
}

function buildProductImageCandidates(
  urls: string[],
  thumbWidthPx?: number,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (url: string) => {
    if (url && !seen.has(url)) {
      seen.add(url);
      out.push(url);
    }
  };
  for (const url of urls) {
    if (!url) continue;
    // Prefer a sized CDN thumb for grid/rail cards; keep original as fallback.
    if (thumbWidthPx && thumbWidthPx > 0) {
      const thumb = toSupabaseThumbnailUrl(url, {
        width: thumbWidthPx,
        quality: 70,
        resize: "contain",
      });
      if (thumb && thumb !== url) push(thumb);
    }
    push(url);
  }
  return out;
}

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    price: number;
    admin_price?: number;
    cut_price?: number;
    image_urls: string[];
    description: string;
    category_name: string;
    average_rating?: number;
    review_count?: number;
    quantity?: number;
    status?: string;
    category_id?: string;
    has_weight?: boolean;
    weight?: number | string;
    weight_unit?: string;
    has_variants?: boolean;
    has_sizes?: boolean;
    has_colors?: boolean;
    colors?: string[];
    sizes?: string[];
    variants?: Array<{
      id?: string;
      size: string | null;
      color?: string | null;
      quantity?: number;
    }>;
  };
  onPress?: () => void;
  onSavePress?: () => void;
  isSaved?: boolean;
  toggleSaveProduct?: (
    productId: string,
  ) => Promise<{ success: boolean; error?: string }>;
  isAuthenticated?: boolean;
  variant?: "special" | "simple" | "home" | "grid"; // "home" rail; "grid" for 2-col screens (default)
  /** When set, adds are attributed to this urgent delivery plan (cart lock). */
  urgentDeliveryId?: string | null;
}

const ProductCard = React.memo(function ProductCard({
  product,
  onPress,
  onSavePress,
  isSaved: propIsSaved,
  toggleSaveProduct: propToggleSaveProduct,
  isAuthenticated: propIsAuthenticated,
  variant = "grid",
  urgentDeliveryId = null,
}: ProductCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { userProfile } = useUserProfile();
  const dispatch = useAppDispatch();
  // Only this product's lines. Subscribing to the whole cart re-renders every card and the home list takes seconds to show the new quantity.
  const cartQty = useAppSelector((state) => {
    let sum = 0;
    const lines = state.cart.items;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].productId === product.id) sum += lines[i].quantity;
    }
    return sum;
  });
  const activeCartLine = useAppSelector((state) => {
    const lines = state.cart.items;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].productId === product.id) return lines[i];
    }
    return undefined;
  });
  const [isSaving, setIsSaving] = useState(false);
  const [imageCandidateIndex, setImageCandidateIndex] = useState(0);
  const [imageRetryNonce, setImageRetryNonce] = useState(0);
  const [variantModalVisible, setVariantModalVisible] = useState(false);
  const [variantModalProduct, setVariantModalProduct] = useState(product);
  const quickAddLock = useRef(false);

  const isGrid = variant === "grid" || !variant;
  const cardWidth = useMemo(() => {
    if (isGrid) return widthToDp(42.67);
    if (variant === "home") return HOME_CARD_WIDTH;
    if (variant === "special") return widthToDp(36.67);
    if (variant === "simple") return widthToDp(28);
    return HOME_CARD_WIDTH;
  }, [isGrid, variant]);

  const imageHeight = useMemo(() => cardWidth, [cardWidth]);

  const scale = isGrid ? 1.45 : variant === "home" ? HOME_TEXT_SCALE : 1;

  const normalizedImageUrls = useMemo(
    () => normalizeProductImageUrls(product.image_urls),
    [product.image_urls],
  );

  const thumbWidthPx = useMemo(
    () => Math.ceil(cardWidth * PixelRatio.get()),
    [cardWidth],
  );

  const imageCandidates = useMemo(
    () => buildProductImageCandidates(normalizedImageUrls, thumbWidthPx),
    [normalizedImageUrls, thumbWidthPx],
  );

  const imageCandidatesRef = useRef(imageCandidates);
  imageCandidatesRef.current = imageCandidates;
  const imageIndexRef = useRef(0);
  const imageRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageRetries = useRef(0);
  const imageRequestId = useRef(0);

  const imageUrlsKey = useMemo(
    () => normalizedImageUrls.join("|"),
    [normalizedImageUrls],
  );

  useEffect(() => {
    imageRetries.current = 0;
    imageIndexRef.current = 0;
    imageRequestId.current += 1;
    setImageCandidateIndex((current) => (current === 0 ? current : 0));
    setImageRetryNonce((current) => (current === 0 ? current : 0));
    return () => {
      if (imageRetryTimer.current) {
        clearTimeout(imageRetryTimer.current);
        imageRetryTimer.current = null;
      }
    };
  }, [product.id, imageUrlsKey]);

  const activeImageUri =
    imageCandidates[
      Math.min(imageCandidateIndex, Math.max(0, imageCandidates.length - 1))
    ] ?? "";
  const imageRequestAtRender = imageRequestId.current;
  const imageSourceUri =
    activeImageUri && imageRetryNonce > 0
      ? `${activeImageUri}${activeImageUri.includes("?") ? "&" : "?"}retry=${imageRetryNonce}`
      : activeImageUri;

  // Determine if user is a customer
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;

  // Get display price: admin_price for customers, price for merchants
  const displayPrice =
    isCustomer &&
    product.admin_price !== null &&
    product.admin_price !== undefined
      ? product.admin_price
      : product.price;

  // Use prop isSaved if provided, otherwise default to false
  const isSaved = propIsSaved !== undefined ? propIsSaved : false;

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push({
        pathname: "/productDetail",
        params: {
          productId: product.id,
          ...(urgentDeliveryId
            ? { urgentDeliveryId: String(urgentDeliveryId) }
            : {}),
        },
      });
    }
  };

  const handleSavePress = async (e?: GestureResponderEvent) => {
    e?.stopPropagation();

    if (onSavePress) {
      onSavePress();
      return;
    }

    if (!propIsAuthenticated) {
      Alert.alert(
        "Login Required",
        "Please login to save products to your favorites.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Login", onPress: () => router.push("/onboarding/login") },
        ],
      );
      return;
    }

    if (!propToggleSaveProduct) {
      Alert.alert("Error", "Save functionality not available");
      return;
    }

    setIsSaving(true);
    try {
      const result = await propToggleSaveProduct(product.id);
      if (!result.success) {
        Alert.alert("Error", result.error || "Failed to save product");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to save product");
    } finally {
      setIsSaving(false);
    }
  };

  const weightLabel = useMemo(() => {
    if (product.has_weight && product.weight) {
      return `${product.weight}${product.weight_unit ? ` ${product.weight_unit}` : ""}`.trim();
    }
    if (product.sizes && product.sizes.length > 0) {
      return product.sizes[0];
    }
    if (product.variants?.[0]?.size) {
      return product.variants[0].size;
    }
    return null;
  }, [product.has_weight, product.weight, product.weight_unit, product.sizes, product.variants]);

  const ratingValue = Number(product.average_rating) || 0;
  const reviewCount = Number(product.review_count) || 0;
  const hasRating = ratingValue > 0;
  const discountPercent =
    product.cut_price && product.cut_price > displayPrice
      ? Math.round(((product.cut_price - displayPrice) / product.cut_price) * 100)
      : 0;
  const showBestSeller = ratingValue >= 4.5;

  const activeStock =
    typeof activeCartLine?.selectedVariant?.quantity === "number"
      ? activeCartLine.selectedVariant.quantity
      : product.quantity && product.quantity > 0
        ? product.quantity
        : undefined;
  const isAtMax =
    activeStock != null && (activeCartLine?.quantity ?? 0) >= activeStock;

  const requireLogin = useCallback(() => {
    Alert.alert(
      "Login Required",
      "Please login to add products to your cart.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Login", onPress: () => router.push("/onboarding/login") },
      ],
    );
  }, []);

  const toCartProduct = useCallback(
    (stock: number): Product =>
      ({
        ...product,
        quantity: stock,
        status: product.status ?? "active",
        category_id: product.category_id ?? "",
      }) as Product,
    [product],
  );

  const addVariantToCart = useCallback(
    (
      variant?: ProductVariantOption,
      showToast = true,
      stockOverride?: number,
    ) => {
      if (propIsAuthenticated === false) {
        requireLogin();
        return false;
      }

      const selectedSize = variant?.size || undefined;
      const selectedColor = variant?.color || undefined;
      const availableStock =
        typeof variant?.quantity === "number"
          ? variant.quantity
          : stockOverride != null
            ? stockOverride
            : product.quantity && product.quantity > 0
              ? product.quantity
              : undefined;

      const existingLine = store.getState().cart.items.find(
        (item) =>
          item.productId === product.id &&
          item.selectedSize === (selectedSize || undefined) &&
          item.selectedColor === (selectedColor || undefined) &&
          JSON.stringify(item.selectedVariant) === JSON.stringify(variant),
      );
      const currentQty = existingLine?.quantity ?? 0;

      if (availableStock != null && availableStock <= 0) {
        Toast.show({
          type: "error",
          text1: "Out of stock",
          text2: "This product is currently unavailable.",
          position: "top",
        });
        return false;
      }

      if (availableStock != null && currentQty >= availableStock) {
        Toast.show({
          type: "info",
          text1: "Quantity limit",
          text2: `Only ${availableStock} available.`,
          position: "top",
        });
        return false;
      }

      const stockForCart =
        availableStock != null && availableStock > 0 ? availableStock : 1;

      const cart = store.getState().cart;
      const lockedId = cart.lockedUrgentDeliveryId;
      const blocked =
        cart.items.length > 0 &&
        (lockedId
          ? !urgentDeliveryId || urgentDeliveryId !== lockedId
          : Boolean(urgentDeliveryId));
      if (blocked) {
        dispatch(showUrgentLockNotice());
        return false;
      }

      dispatch(
        addToCart({
          product: toCartProduct(stockForCart),
          quantity: 1,
          selectedSize: selectedSize || undefined,
          selectedColor: selectedColor || undefined,
          selectedVariant: variant,
          urgentDeliveryId: urgentDeliveryId ?? null,
        }),
      );

      if (showToast) {
        Toast.show({
          type: "success",
          text1: "Added to cart",
          text2: product.name,
          position: "top",
        });
      }
      return true;
    },
    [
      dispatch,
      product,
      propIsAuthenticated,
      requireLogin,
      toCartProduct,
      urgentDeliveryId,
    ],
  );

  const handleQuickAdd = useCallback((e?: GestureResponderEvent) => {
    e?.stopPropagation();
    if (propIsAuthenticated === false) {
      requireLogin();
      return;
    }

    if (cartQty > 0 && activeCartLine) {
      addVariantToCart(
        activeCartLine.selectedVariant,
        false,
        activeCartLine.selectedVariant?.quantity ??
          activeCartLine.product.quantity,
      );
      return;
    }

    const resolved = {
      ...product,
      variants: normalizeVariants(product.variants),
      has_variants: product.has_variants,
      quantity: product.quantity,
    };
    const variantsMissing =
      resolved.has_variants === true &&
      normalizeVariants(resolved.variants).length === 0;

    if (productNeedsVariantPicker(resolved)) {
      setVariantModalProduct({ ...product, ...resolved });
      setVariantModalVisible(true);
      return;
    }

    if (typeof resolved.quantity === "number" && resolved.quantity <= 0) {
      Toast.show({
        type: "error",
        text1: "Out of stock",
        text2: "This product is currently unavailable.",
        position: "top",
      });
      return;
    }

    // Quantity changes in the cart immediately. Variant and stock lookup follows.
    const added = addVariantToCart(undefined, false, resolved.quantity);
    if (!added) return;

    if (!variantsMissing || quickAddLock.current) return;
    quickAddLock.current = true;

    const productId = product.id;
    void (async () => {
      try {
        const fetched = await fetchProductVariantFields(productId);
        if (!fetched) return;
        const next = { ...resolved, ...fetched };

        const plainLineId = () => {
          const lines = store.getState().cart.items;
          for (let i = lines.length - 1; i >= 0; i--) {
            if (lines[i].productId === productId && !lines[i].selectedVariant) {
              return lines[i].id;
            }
          }
          return null;
        };

        if (productNeedsVariantPicker(next)) {
          const variants = normalizeVariants(next.variants);
          if (variants.length === 1) {
            store.dispatch(
              syncQuickAddDetails({
                productId,
                quantity: next.quantity,
                variant: variants[0],
              }),
            );
            return;
          }
          const lineId = plainLineId();
          if (lineId) store.dispatch(removeFromCart(lineId));
          setVariantModalProduct({ ...product, ...next });
          setVariantModalVisible(true);
          return;
        }

        const fetchedQty = next.quantity;
        if (typeof fetchedQty === "number" && fetchedQty <= 0) {
          const lineId = plainLineId();
          if (lineId) store.dispatch(removeFromCart(lineId));
          Toast.show({
            type: "error",
            text1: "Out of stock",
            text2: "This product is currently unavailable.",
            position: "top",
          });
          return;
        }

        if (typeof fetchedQty === "number") {
          store.dispatch(
            syncQuickAddDetails({ productId, quantity: fetchedQty }),
          );
        }
      } finally {
        quickAddLock.current = false;
      }
    })();
  }, [
    activeCartLine,
    addVariantToCart,
    cartQty,
    product,
    propIsAuthenticated,
    requireLogin,
  ]);

  const handleDecrement = useCallback((e?: GestureResponderEvent) => {
    e?.stopPropagation();
    if (!activeCartLine) return;
    dispatch(decrementQuantity(activeCartLine.id));
  }, [activeCartLine, dispatch]);

  const handleVariantConfirm = useCallback(
    (variant: ProductVariantOption) => {
      setVariantModalVisible(false);
      addVariantToCart(variant, false);
    },
    [addVariantToCart],
  );

  const addBtnSize = 32;
  const addHitSize = 48;
  const addControlTop = imageHeight - addBtnSize / 2 - (isGrid ? 2 : 0);

  return (
    <>
      <View
        collapsable={false}
        style={[
          styles.homeCard,
          {
            width: cardWidth,
            borderRadius: isGrid ? 14 : CARD_RADIUS,
          },
        ]}
      >
      <TouchableOpacity
        activeOpacity={0.45}
        delayPressIn={0}
        onPress={handlePress}
      >
        <View
          pointerEvents="none"
          style={[
            styles.homeImageWrap,
            {
              width: cardWidth,
              height: imageHeight,
              borderTopLeftRadius: isGrid ? 14 : CARD_RADIUS,
              borderTopRightRadius: isGrid ? 14 : CARD_RADIUS,
            },
          ]}
        >
          {imageSourceUri ? (
            <Image
              pointerEvents="none"
              source={{ uri: imageSourceUri }}
              style={{ width: cardWidth, height: imageHeight }}
              contentFit="contain"
              contentPosition="center"
              cachePolicy="memory-disk"
              recyclingKey={`${product?.id}-${imageCandidateIndex}-${imageRetryNonce}-contain`}
              onError={() => {
                if (imageRequestId.current !== imageRequestAtRender) return;
                imageRequestId.current += 1;
                const list = imageCandidatesRef.current;
                const next = imageIndexRef.current + 1;
                if (next < list.length) {
                  imageIndexRef.current = next;
                  setImageCandidateIndex(next);
                  return;
                }
                if (imageRetries.current >= 2 || imageRetryTimer.current) return;
                imageRetryTimer.current = setTimeout(() => {
                  imageRetryTimer.current = null;
                  imageRetries.current += 1;
                  imageIndexRef.current = 0;
                  imageRequestId.current += 1;
                  setImageCandidateIndex(0);
                  setImageRetryNonce((value) => value + 1);
                }, 800);
              }}
            />
          ) : null}
          {hasRating ? (
            <View
              style={[
                styles.homeRatingBadge,
                {
                  borderRadius: Math.round(10 * scale),
                  paddingHorizontal: Math.round(5 * scale),
                  paddingVertical: Math.round(2.5 * scale),
                },
              ]}
            >
              <Ionicons
                name="star"
                size={Math.round(8 * scale)}
                color={CARD_ACCENT}
              />
              <Text style={[styles.homeRatingValue, { fontSize: 8 * scale }]}>
                {ratingValue.toFixed(1)}
              </Text>
              {reviewCount > 0 ? (
                <Text style={[styles.homeReviewCount, { fontSize: 7 * scale }]}>
                  ({reviewCount})
                </Text>
              ) : null}
            </View>
          ) : null}
          {showBestSeller ? (
            <View
              style={[
                styles.homeBestSeller,
                {
                  bottom: Math.round(8 * scale),
                  left: Math.round(6 * scale),
                  borderRadius: Math.round(8 * scale),
                  paddingHorizontal: Math.round(5 * scale),
                  paddingVertical: Math.round(2 * scale),
                },
              ]}
            >
              <Ionicons
                name="checkmark-circle"
                size={Math.round(10 * scale)}
                color={CARD_ACCENT}
              />
              <Text
                style={[styles.homeBestSellerText, { fontSize: 7 * scale }]}
              >
                Best Seller
              </Text>
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.homeDetails,
            isGrid && styles.homeDetailsGrid,
            styles.homeDetailsNoMeta,
          ]}
        >
          <Text
            style={[
              styles.homeName,
              {
                fontSize: 9 * scale,
                lineHeight: Math.round(12 * scale),
                paddingRight: Math.round(addBtnSize),
              },
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {product.name}
          </Text>
          {weightLabel ? (
            <Text
              style={[
                styles.homeWeight,
                {
                  fontSize: 7.5 * scale,
                  lineHeight: Math.round(10 * scale),
                  paddingRight: Math.round(addBtnSize),
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {weightLabel}
            </Text>
          ) : null}
          <View style={styles.homeDivider} />
          <View style={styles.homePriceRow}>
            <Text
              style={[
                styles.homePrice,
                { fontSize: 11 * scale, lineHeight: Math.round(14 * scale) },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {formatCurrency(displayPrice)}
            </Text>
            {product.cut_price && product.cut_price > displayPrice ? (
              <Text
                style={[
                  styles.homeCutPrice,
                  { fontSize: 8 * scale, lineHeight: Math.round(10 * scale) },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {formatCurrency(product.cut_price)}
              </Text>
            ) : null}
            {discountPercent > 0 ? (
              <View
                style={[
                  styles.homeOffBadge,
                  {
                    borderRadius: Math.round(5 * scale),
                    paddingHorizontal: Math.round(4 * scale),
                    paddingVertical: Math.round(2 * scale),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.homeOffText,
                    { fontSize: 7 * scale, lineHeight: Math.round(9 * scale) },
                  ]}
                  numberOfLines={1}
                >
                  {discountPercent}% OFF
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
      <Pressable
        style={[styles.homeSaveButton, { opacity: isSaving ? 0.6 : 1 }]}
        onPress={handleSavePress}
        disabled={isSaving}
        hitSlop={10}
      >
        <Ionicons
          name={isSaved ? "heart" : "heart-outline"}
          size={16}
          color={isSaved ? CARD_ACCENT : "#323135"}
        />
      </Pressable>
      {cartQty > 0 ? (
        <View
          style={[
            styles.homeStepper,
            {
              top: addControlTop,
              height: addBtnSize,
              borderRadius: addBtnSize / 2,
              right: isGrid ? 8 : 6,
            },
          ]}
        >
          <Pressable
            style={styles.homeStepperBtn}
            onPressIn={handleDecrement}
            hitSlop={12}
          >
            <Ionicons name="remove" size={18} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.homeStepperCount}>{cartQty}</Text>
          <Pressable
            style={[
              styles.homeStepperBtn,
              isAtMax && styles.homeStepperBtnDisabled,
            ]}
            onPressIn={handleQuickAdd}
            hitSlop={12}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : (
        <View
          style={[
            styles.homeAddHit,
            {
              top: addControlTop - (addHitSize - addBtnSize) / 2,
              right: isGrid ? 2 : 0,
            },
          ]}
        >
          <Pressable
            style={styles.homeAddTouch}
            onPressIn={handleQuickAdd}
            hitSlop={16}
          >
            <View style={styles.homeAddButton}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>
      )}
      </View>
      <ProductVariantModal
        visible={variantModalVisible}
        product={variantModalProduct}
        onClose={() => setVariantModalVisible(false)}
        onConfirm={handleVariantConfirm}
      />
    </>
  );
});

export default ProductCard;

const styles = StyleSheet.create({
  container: {
    // width is now dynamic based on variant prop
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: "hidden",
    marginBottom: heightToDp(1.5), // ~12px - reduced margin
  },
  imageContainer: {
    position: "relative",
    // width: widthToDp(10),
    height: widthToDp(32), // ~120px - reduced image size
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F5F5F5",
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  saveButton: {
    position: "absolute",
    top: widthToDp(1.6), // ~6px - closer to edge
    right: widthToDp(1.6), // ~6px - closer to edge
    width: widthToDp(6.4), // ~24px - slightly smaller
    height: widthToDp(6.4), // ~24px
    borderRadius: widthToDp(3.2), // ~12px (circular)
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  saveIcon: {
    fontSize: widthToDp(3.47), // ~13px
  },
  discountBadge: {
    position: "absolute",
    top: widthToDp(2.13), // 8px
    left: widthToDp(2.13), // 8px
    paddingHorizontal: widthToDp(2.13), // 8px
    paddingVertical: widthToDp(0.8), // 3px
    borderRadius: 6,
  },
  discountText: {
    fontSize: widthToDp(2.93), // 11px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  productInfo: {
    padding: widthToDp(2), // ~7.5px - reduced padding for compact design
    paddingTop: widthToDp(1.6), // ~6px top padding
    alignItems: "flex-start", // Left align all content
  },
  productName: {
    fontSize: widthToDp(3), // ~13px - slightly smaller
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.75), // ~6px
    textAlign: "left", // Left align product name
    width: "100%",
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start", // Left align prices
    gap: widthToDp(1.33), // ~5px
    marginBottom: heightToDp(0.5), // ~4px
    flexWrap: "wrap", // Allow wrapping on very small screens
  },
  currentPrice: {
    fontSize: widthToDp(2.73), // ~14px - larger, bold for current price
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  originalPrice: {
    fontSize: widthToDp(2.93), // ~11px - smaller for original price
    fontWeight: "400",
    fontFamily: "Poppins",
    textDecorationLine: "line-through",
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start", // Left align rating
    gap: widthToDp(0.8), // ~3px
    marginTop: heightToDp(0.25), // ~2px
  },
  starIcon: {
    fontSize: widthToDp(3.2), // ~12px
  },
  ratingText: {
    fontSize: widthToDp(2.93), // ~11px - slightly smaller
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  addToCartButton: {
    paddingVertical: widthToDp(1.6), // 6px
    borderRadius: 8,
    alignItems: "center",
    marginTop: widthToDp(0.8), // 3px
  },
  addToCartText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 18,
  },
  homeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: CARD_RADIUS,
    overflow: "visible",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  homeImageWrap: {
    width: "100%",
    borderTopLeftRadius: CARD_RADIUS,
    borderTopRightRadius: CARD_RADIUS,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  homeRatingBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 3,
    gap: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E5E5",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  homeRatingValue: {
    fontFamily: "Poppins",
    fontSize: 8,
    fontWeight: "700",
    color: "#111111",
  },
  homeReviewCount: {
    fontFamily: "Poppins",
    fontSize: 7,
    fontWeight: "400",
    color: "#8A8A8A",
  },
  homeSaveButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  homeMetaRow: {
    paddingHorizontal: 5,
    marginTop: 2,
    minHeight: 12,
    justifyContent: "center",
  },
  homeMetaRowGrid: {
    paddingHorizontal: 8,
    minHeight: 16,
  },
  homeBestSeller: {
    position: "absolute",
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: CARD_ACCENT_SOFT,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
    zIndex: 2,
  },
  homeBestSellerText: {
    fontFamily: "Poppins",
    fontSize: 7,
    fontWeight: "600",
    color: CARD_ACCENT,
  },
  homeDetails: {
    width: "100%",
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  homeDetailsGrid: {
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  homeDetailsNoMeta: {
    paddingTop: 10,
  },
  homeName: {
    fontFamily: "Poppins",
    fontSize: 9,
    fontWeight: "700",
    color: "#111111",
    marginTop: 1,
    includeFontPadding: false,
  },
  homeWeight: {
    fontFamily: "Poppins",
    fontSize: 7.5,
    color: "#8A8A8A",
    marginTop: 2,
    includeFontPadding: false,
  },
  homeDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E8E8E8",
    marginVertical: 5,
  },
  homePriceBlock: {
    width: "100%",
    gap: 3,
  },
  homePriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
    maxWidth: "100%",
    paddingRight: 4,
  },
  homePrice: {
    fontFamily: "Poppins",
    fontSize: 11,
    fontWeight: "700",
    color: "#111111",
    flexShrink: 1,
    includeFontPadding: false,
  },
  homeCutPrice: {
    fontFamily: "Poppins",
    fontSize: 8,
    color: "#9A9A9A",
    textDecorationLine: "line-through",
    flexShrink: 1,
    includeFontPadding: false,
  },
  homeOffBadge: {
    alignSelf: "center",
    backgroundColor: CARD_ACCENT_SOFT,
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 2,
    maxWidth: "100%",
  },
  homeOffText: {
    fontFamily: "Poppins",
    fontSize: 7,
    fontWeight: "700",
    color: CARD_ACCENT,
    includeFontPadding: false,
  },
  homeAddHit: {
    position: "absolute",
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
    elevation: 20,
  },
  homeAddTouch: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  homeAddButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CARD_ACCENT,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 6,
  },
  homeStepper: {
    position: "absolute",
    right: 6,
    top: 0,
    height: 24,
    borderRadius: 12,
    backgroundColor: CARD_ACCENT,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 2,
    zIndex: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 20,
  },
  homeStepperBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  homeStepperBtnDisabled: {
    opacity: 0.4,
  },
  homeStepperCount: {
    minWidth: 14,
    textAlign: "center",
    color: "#FFFFFF",
    fontFamily: "Poppins",
    fontSize: 10,
    fontWeight: "700",
  },
});
