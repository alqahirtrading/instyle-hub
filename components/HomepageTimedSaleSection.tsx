import React, { useState } from "react";
import {
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { HOME_SECTION_GAP } from "@/constants/homepageSpacing";
import { DEFAULT_COLORED_SECTION_COLOR } from "@/hooks/useHomeAppearanceSettings";
import { HomepageSection } from "@/hooks/useHomepageSections";
import { useSavedProducts } from "@/hooks/useSavedProducts";
import { useUserProfile } from "@/hooks/useUserProfile";
import { navigateHomepageViewAll } from "@/src/utils/homepageViewAllParams";
import ProductCard from "./ProductCard";
import ViewAllButton from "./ViewAllButton";
import HorizontalProductRail from "./homepage/HorizontalProductRail";
import SectionCountdown, {
  isSectionCountdownExpired,
} from "./homepage/SectionCountdown";

interface HomepageTimedSaleSectionProps {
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

export default function HomepageTimedSaleSection({
  section,
  limit = 6,
}: HomepageTimedSaleSectionProps) {
  const { isAuthenticated } = useUserProfile();
  const { toggleSaveProduct, isProductSaved } = useSavedProducts();
  const [expired, setExpired] = useState(() =>
    isSectionCountdownExpired(section.end_time),
  );

  const validProducts = section.products.filter(
    (product) =>
      product && product.id && product.name && product.status === "active",
  );
  const displayProducts = validProducts.slice(0, limit);

  const backgroundColor =
    section.background_color || DEFAULT_COLORED_SECTION_COLOR;
  const backgroundImage = section.background_image;
  const textColor = isLightColor(backgroundColor) ? "#111111" : "#FFFFFF";

  const handleViewAll = () => {
    navigateHomepageViewAll(section);
  };

  if (expired || validProducts.length === 0) {
    return null;
  }

  const timerHeight = heightToDp(4.8);
  const timerSlant = widthToDp(4.2);

  const content = (
    <View style={styles.inner}>
      <View style={[styles.header, { minHeight: timerHeight }]}>
        <View style={[styles.timerSlot, { height: timerHeight }]}>
          <View
            style={[
              styles.timerChip,
              {
                height: timerHeight,
                paddingRight: timerSlant + widthToDp(1.5),
              },
            ]}
          >
            <SectionCountdown
              endTime={section.end_time}
              textColor="#111111"
              textStyle={styles.timerText}
              onExpired={() => setExpired(true)}
            />
            {/* Cut bottom-right so only the right edge slants inward */}
            <View
              pointerEvents="none"
              style={[
                styles.timerSlantCut,
                {
                  borderBottomWidth: timerHeight,
                  borderBottomColor: backgroundColor,
                  borderLeftWidth: timerSlant,
                },
              ]}
            />
          </View>
        </View>
        <Text
          style={[styles.sectionTitle, { color: textColor }]}
          numberOfLines={1}
          pointerEvents="none"
        >
          {section.title}
        </Text>
        <ViewAllButton
          variant="text"
          onPress={handleViewAll}
          accessibilityLabel={`View all ${section.title}`}
          style={[styles.viewAllSlot, { height: timerHeight }]}
          textStyle={[styles.viewAllText, { color: textColor }]}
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
    paddingBottom: heightToDp(1.6),
    borderRadius: 24,
    overflow: "hidden",
  },
  backgroundImage: {
    resizeMode: "cover",
    borderRadius: 24,
  },
  inner: {
    paddingTop: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: heightToDp(1.8),
    position: "relative",
  },
  timerSlot: {
    zIndex: 2,
    justifyContent: "center",
  },
  timerChip: {
    backgroundColor: "#FFFFFF",
    paddingLeft: widthToDp(3.2),
    justifyContent: "center",
    alignItems: "flex-start",
    overflow: "hidden",
    minWidth: widthToDp(30),
  },
  timerSlantCut: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    borderStyle: "solid",
    borderLeftColor: "transparent",
  },
  timerText: {
    fontSize: widthToDp(3.5),
    fontWeight: "700",
    letterSpacing: 0.5,
    fontFamily: "Poppins",
  },
  sectionTitle: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(4.2),
    letterSpacing: 0.2,
  },
  viewAllSlot: {
    zIndex: 2,
    marginLeft: "auto",
    paddingRight: widthToDp(4),
    justifyContent: "center",
  },
  viewAllText: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.4),
    fontWeight: "700",
  },
  productsList: {
    paddingHorizontal: widthToDp(4),
    paddingBottom: heightToDp(0.8),
  },
});
