import React from "react";
import {
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import {
  DEFAULT_COLORED_SECTION_COLOR,
  useHomeAppearanceSettings,
} from "../hooks/useHomeAppearanceSettings";
import { HomepageSection } from "../hooks/useHomepageSections";
import { useSavedProducts } from "../hooks/useSavedProducts";
import { useUserProfile } from "../hooks/useUserProfile";
import { navigateHomepageViewAll } from "../src/utils/homepageViewAllParams";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";
import HorizontalProductRail from "./homepage/HorizontalProductRail";

interface HomepageSpecialSectionProps {
  section: HomepageSection;
  limit?: number;
}

function isLightColor(hex: string) {
  const raw = (hex || "").replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (full.length !== 6) return true;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return true;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

export default function HomepageSpecialSection({
  section,
  limit = 6,
}: HomepageSpecialSectionProps) {
  const { isAuthenticated } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();
  const { coloredSectionBackgroundColor } = useHomeAppearanceSettings();

  const validProducts = section.products.filter(
    (product) =>
      product && product.id && product.name && product.status === "active",
  );
  const displayProducts = validProducts.slice(0, limit);

  const backgroundColor =
    coloredSectionBackgroundColor ||
    section.background_color ||
    DEFAULT_COLORED_SECTION_COLOR;
  const backgroundImage = section.background_image;
  const textColor = isLightColor(backgroundColor) ? "#111111" : "#FFFFFF";

  const handleViewAll = () => {
    navigateHomepageViewAll(section);
  };

  if (validProducts.length === 0) {
    return null;
  }

  const content = (
    <View style={styles.inner}>
      <View style={styles.header}>
        <Text
          style={[styles.sectionTitle, { color: textColor }]}
          numberOfLines={1}
        >
          {section.title}
        </Text>
        <ViewAllButton
          onPress={handleViewAll}
          accessibilityLabel={`View all ${section.title}`}
        />
      </View>
      <HorizontalProductRail
        data={displayProducts}
        autoScroll
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.productsList}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            isSaved={isProductSaved(item.id)}
            toggleSaveProduct={toggleSaveProduct}
            isAuthenticated={isAuthenticated}
            variant="home"
          />
        )}
      />
    </View>
  );

  if (backgroundImage) {
    return (
      <ImageBackground
        source={{ uri: backgroundImage }}
        style={styles.backgroundContainer}
        imageStyle={styles.backgroundImage}
      >
        {content}
      </ImageBackground>
    );
  }

  return (
    <View style={[styles.backgroundContainer, { backgroundColor }]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  backgroundContainer: {
    marginHorizontal: widthToDp(4.5),
    marginBottom: HOME_SECTION_GAP,
    paddingTop: heightToDp(1.8),
    paddingBottom: heightToDp(0.8),
    borderRadius: 24,
    // Avoid overflow:"hidden" here — it can make the first View All tap miss
    // inside the parent home FlatList on iOS.
  },
  backgroundImage: {
    resizeMode: "cover",
    borderRadius: 24,
  },
  inner: {
    paddingTop: heightToDp(0.2),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4),
    marginBottom: heightToDp(1.4),
    zIndex: 5,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(4.4),
    letterSpacing: 0.2,
    paddingRight: widthToDp(2),
  },
  productsList: {
    paddingHorizontal: widthToDp(4),
    paddingBottom: heightToDp(0.4),
  },
});
