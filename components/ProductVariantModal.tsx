import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import supabase from "@/constants/supabase";
import { useColorScheme } from "@/hooks/useColorScheme";
import { Product } from "@/src/types/products";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export type ProductVariantOption = {
  id?: string;
  size: string | null;
  color?: string | null;
  quantity?: number;
};

interface ProductVariantModalProps {
  visible: boolean;
  product: {
    id: string;
    name: string;
    has_variants?: boolean;
    variants?: ProductVariantOption[];
    sizes?: string[];
    colors?: string[];
  };
  onClose: () => void;
  onConfirm: (variant: ProductVariantOption) => void;
}

function variantLabel(variant: ProductVariantOption) {
  if (variant.size && variant.color) {
    return `${variant.size} - ${variant.color}`;
  }
  return variant.size || variant.color || "Variant";
}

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

function buildFallbackVariants(product: ProductVariantModalProps["product"]) {
  const sizes = product.sizes?.filter(Boolean) ?? [];
  const colors = product.colors?.filter(Boolean) ?? [];
  if (sizes.length === 0 && colors.length === 0) return [];
  if (sizes.length > 0 && colors.length > 0) {
    return sizes.flatMap((size) =>
      colors.map((color) => ({
        size,
        color,
      })),
    );
  }
  if (sizes.length > 0) {
    return sizes.map((size) => ({ size, color: null }));
  }
  return colors.map((color) => ({ size: null, color }));
}

export default function ProductVariantModal({
  visible,
  product,
  onClose,
  onConfirm,
}: ProductVariantModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState<ProductVariantOption[]>(
    product.variants ?? [],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;

    let cancelled = false;
    const load = async () => {
      const existing = normalizeVariants(product.variants);
      if (existing.length > 0) {
        setVariants(existing);
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("products")
          .select("has_variants, variants, has_sizes, sizes, has_colors, colors")
          .eq("id", product.id)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          setVariants(buildFallbackVariants(product));
          return;
        }

        const fetched = normalizeVariants((data as Product | null)?.variants);
        if (fetched.length > 0) {
          setVariants(fetched);
          return;
        }
        setVariants(
          buildFallbackVariants({
            ...product,
            sizes: (data as Product | null)?.sizes ?? product.sizes,
            colors: (data as Product | null)?.colors ?? product.colors,
          }),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setSelectedId(null);
    load();
    return () => {
      cancelled = true;
    };
  }, [visible, product.id]);

  const selectedVariant = useMemo(
    () =>
      variants.find(
        (variant, index) => (variant.id || `variant-${index}`) === selectedId,
      ),
    [variants, selectedId],
  );

  const handleConfirm = () => {
    if (!selectedVariant) return;
    onConfirm(selectedVariant);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <Text style={[styles.title, { color: colors.darkText }]}>
            Select variant
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            {product.name}
          </Text>

          {loading ? (
            <ActivityIndicator
              color={colors.primary}
              style={styles.loader}
            />
          ) : variants.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              No variants available for this product.
            </Text>
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
            >
              {variants.map((variant, index) => {
                const key = variant.id || `variant-${index}`;
                const knownOut =
                  typeof variant.quantity === "number" && variant.quantity <= 0;
                const isSelected = selectedId === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.variantItem,
                      {
                        backgroundColor: knownOut
                          ? colors.lightGray
                          : isSelected
                            ? colors.primary + "20"
                            : "#F6F6F6",
                        borderColor: isSelected
                          ? colors.primary
                          : "transparent",
                        opacity: knownOut ? 0.55 : 1,
                      },
                    ]}
                    disabled={knownOut}
                    onPress={() => setSelectedId(key)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.variantLabel,
                        {
                          color: knownOut ? colors.secondaryText : colors.darkText,
                          fontWeight: isSelected ? "700" : "500",
                        },
                      ]}
                    >
                      {variantLabel(variant)}
                    </Text>
                    {typeof variant.quantity === "number" ? (
                      <Text
                        style={[
                          styles.variantQty,
                          { color: colors.secondaryText },
                        ]}
                      >
                        {knownOut ? "Out of stock" : `Qty: ${variant.quantity}`}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <View style={styles.actions}>
            <CustomButton
              title="Cancel"
              variant="outline"
              size="medium"
              onPress={onClose}
              containerStyle={styles.actionButton}
            />
            <CustomButton
              title="Add to cart"
              variant="primary"
              size="medium"
              onPress={handleConfirm}
              disabled={!selectedVariant}
              containerStyle={styles.actionButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: widthToDp(5.33),
    paddingTop: heightToDp(2.4),
    paddingBottom: heightToDp(4),
    maxHeight: "70%",
  },
  title: {
    fontFamily: "Poppins",
    fontSize: widthToDp(4.8),
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.47),
    textAlign: "center",
    marginTop: heightToDp(0.6),
    marginBottom: heightToDp(1.6),
  },
  loader: {
    marginVertical: heightToDp(4),
  },
  emptyText: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.47),
    textAlign: "center",
    marginVertical: heightToDp(3),
  },
  list: {
    maxHeight: heightToDp(32),
  },
  listContent: {
    gap: heightToDp(1),
    paddingBottom: heightToDp(1),
  },
  variantItem: {
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1.4),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  variantLabel: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.73),
    flex: 1,
    marginRight: widthToDp(2),
  },
  variantQty: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.2),
  },
  actions: {
    marginTop: heightToDp(1.6),
    gap: heightToDp(1),
  },
  actionButton: {
    width: "100%",
  },
});
