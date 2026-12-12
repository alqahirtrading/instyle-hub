import { heightToDp, widthToDp } from "@/constants/Responsive";
import { HOME_SECTION_GAP } from "@/constants/homepageSpacing";
import { HomeAdBanner } from "@/src/types/homeAdBanners";
import { router } from "expo-router";
import React from "react";
import RemoteImage from "./RemoteImage";
import {
  Linking,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";

const HOME_GUTTER = widthToDp(6.93);
const BANNER_SURFACE = "#F2EEE1";

function destinationForBanner(banner: HomeAdBanner) {
  switch (banner.link_type) {
    case "product":
      if (!banner.product_id) return null;
      return {
        pathname: "/productDetail" as const,
        params: { productId: banner.product_id },
      };
    case "category":
      if (!banner.category_id) return null;
      return {
        pathname: "/subcategories" as const,
        params: {
          categoryId: banner.category_id,
          categoryName: banner.category_name || "",
        },
      };
    case "subcategory":
      if (!banner.subcategory_id) return null;
      return {
        pathname: "/SearchResults" as const,
        params: {
          subcategoryId: banner.subcategory_id,
          subcategoryName: banner.subcategory_name || "",
        },
      };
    case "external":
      if (!banner.external_url) return null;
      return { externalUrl: banner.external_url };
    default:
      return null;
  }
}

function BannerCard({
  banner,
  style,
}: {
  banner: HomeAdBanner;
  style?: ViewStyle;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const destination = destinationForBanner(banner);
  const imageUri = banner.image?.trim() ?? "";

  const handlePress = () => {
    if (!destination) return;
    if ("externalUrl" in destination) {
      Linking.openURL(destination.externalUrl).catch((error) => {
        console.error("Failed to open external URL:", error);
      });
      return;
    }
    router.push(destination);
  };

  const frameStyle = [styles.bannerFrame, style, { backgroundColor: BANNER_SURFACE }];
  const borderRadius =
    (StyleSheet.flatten(style)?.borderRadius as number | undefined) ?? 11;

  const content = (
    <View style={frameStyle}>
      <RemoteImage
        uri={imageUri}
        style={[styles.image, { borderRadius, backgroundColor: BANNER_SURFACE }]}
        contentFit="cover"
        transition={150}
        backgroundColor={BANNER_SURFACE}
        recyclingKey={banner.id}
        thumb={{
          width: Math.round(screenWidth * PixelRatio.get()),
          quality: 75,
        }}
      />
      {banner.show_ad_badge ? (
        <View style={styles.adBadge}>
          <Text style={styles.adBadgeText}>Ad</Text>
        </View>
      ) : null}
    </View>
  );

  if (!destination) {
    return content;
  }

  return (
    <Pressable onPress={handlePress} accessibilityRole="button">
      {content}
    </Pressable>
  );
}

interface HomeStaticBannersProps {
  banners: HomeAdBanner[];
}

export default function HomeStaticBanners({ banners }: HomeStaticBannersProps) {
  if (!banners.length) {
    return null;
  }

  return (
    <View style={styles.container}>
      {banners.map((banner) => (
        <BannerCard
          key={banner.id}
          banner={banner}
          style={styles.topStripBanner}
        />
      ))}
    </View>
  );
}

interface HomeStackedPromoBannersProps {
  banners: HomeAdBanner[];
}

export function HomeStackedPromoBanners({
  banners,
}: HomeStackedPromoBannersProps) {
  // Show up to two stacked promo ads between carousel and Offers For You
  const visibleBanners = banners.slice(0, 2);
  if (!visibleBanners.length) {
    return null;
  }

  return (
    <View style={styles.stackedContainer}>
      {visibleBanners.map((banner) => (
        <BannerCard
          key={banner.id}
          banner={banner}
          style={styles.promoBanner}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: HOME_GUTTER,
    marginTop: heightToDp(1.2),
    marginBottom: HOME_SECTION_GAP,
    gap: heightToDp(1.2),
  },
  stackedContainer: {
    marginHorizontal: HOME_GUTTER,
    gap: heightToDp(1.2),
    marginBottom: HOME_SECTION_GAP,
  },
  bannerFrame: {
    width: "100%",
    borderRadius: 11,
    overflow: "hidden",
    position: "relative",
    backgroundColor: BANNER_SURFACE,
  },
  topStripBanner: {
    aspectRatio: 325 / 60,
    borderRadius: 18,
  },
  promoBanner: {
    aspectRatio: 317 / 107,
  },
  quizBanner: {
    aspectRatio: 317 / 102,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  adBadge: {
    position: "absolute",
    right: widthToDp(2.5),
    bottom: heightToDp(0.8),
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    borderRadius: 6,
    paddingHorizontal: widthToDp(2),
    paddingVertical: heightToDp(0.3),
  },
  adBadgeText: {
    color: "#FFFFFF",
    fontSize: widthToDp(2.8),
    fontWeight: "600",
  },
});
