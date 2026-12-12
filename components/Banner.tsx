import { imagePath } from "@/assets/images/imagepath";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import RemoteImage from "./RemoteImage";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import { useBanners } from "../hooks/useBanners";
import { useColorScheme } from "../hooks/useColorScheme";
import supabase from "../constants/supabase";
import { toSupabaseThumbnailUrl } from "../src/utils/supabaseImage";

interface BannerProps {
  showPagination?: boolean;
}

const BANNER_SETTINGS_ID = "3c42e792-e3cb-4a83-9a99-8e1f8948b4c6";
const DEFAULT_BANNER_SPEED_SECONDS = 3;
const BANNER_PLACEHOLDER_URI = "https://via.placeholder.com/1200x300";
const BANNER_SURFACE = "#F2EEE1";

function BannerImage({ imageUrl }: { imageUrl?: string | null }) {
  if (!imageUrl) {
    return (
      <Image
        source={{ uri: BANNER_PLACEHOLDER_URI }}
        style={styles.bannerImage}
        contentFit="fill"
        backgroundColor={BANNER_SURFACE}
      />
    );
  }

  return (
    <RemoteImage
      uri={imageUrl}
      style={styles.bannerImage}
      contentFit="fill"
      backgroundColor={BANNER_SURFACE}
      recyclingKey={imageUrl}
      thumb={{ quality: 75 }}
    />
  );
}

export default function Banner({ showPagination = true }: BannerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { banners, loading } = useBanners();
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [pageWidth, setPageWidth] = useState(0);
  const [autoScrollSpeedSeconds, setAutoScrollSpeedSeconds] = useState(
    DEFAULT_BANNER_SPEED_SECONDS,
  );
  const scrollRef = useRef<ScrollView>(null);
  const autoScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  // Fetch global banner speed from banner_settings single row.
  useEffect(() => {
    let isMounted = true;

    const fetchBannerSpeed = async () => {
      try {
        const { data, error } = await supabase
          .from("banner_settings")
          .select("speed_seconds, is_active")
          .eq("id", BANNER_SETTINGS_ID)
          .maybeSingle();

        if (error) {
          console.warn("[Banner] Failed to fetch banner speed:", error.message);
          return;
        }

        if (!data || data.is_active === false) return;

        const speedSeconds = Number(data.speed_seconds);
        if (
          isMounted &&
          Number.isFinite(speedSeconds) &&
          speedSeconds >= 1
        ) {
          setAutoScrollSpeedSeconds(speedSeconds);
        }
      } catch (error) {
        console.warn("[Banner] Unexpected error fetching banner speed:", error);
      }
    };

    fetchBannerSpeed();

    return () => {
      isMounted = false;
    };
  }, []);

  // Prefetch first few banner images to improve perceived load time (especially on iOS).
  useEffect(() => {
    if (loading || !banners || banners.length === 0) return;
    const urls = banners
      .map((b: any) => b?.image)
      .filter((u: any) => typeof u === "string" && u.length > 0)
      .slice(0, 3)
      .map((u: string) => toSupabaseThumbnailUrl(u, { quality: 75 }));
    urls.forEach((u) => {
      Image.prefetch(u).catch(() => {});
    });
  }, [loading, banners]);

  // Auto-rotate banners using configurable speed from banner_settings.
  useEffect(() => {
    if (autoScrollIntervalRef.current) {
      clearInterval(autoScrollIntervalRef.current);
      autoScrollIntervalRef.current = null;
    }

    if (banners.length > 1 && !loading && pageWidth > 0) {
      autoScrollIntervalRef.current = setInterval(() => {
        setCurrentBannerIndex((prevIndex) => {
          const nextIndex = (prevIndex + 1) % banners.length;
          scrollRef.current?.scrollTo({
            x: nextIndex * pageWidth,
            animated: true,
          });
          return nextIndex;
        });
      }, autoScrollSpeedSeconds * 1000);

      return () => {
        if (autoScrollIntervalRef.current) {
          clearInterval(autoScrollIntervalRef.current);
        }
      };
    }
  }, [banners.length, loading, autoScrollSpeedSeconds, pageWidth]);

  // Handle manual scroll
  const handleScroll = (event: any) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const bannerWidth = pageWidth || widthToDp(86.14);
    if (bannerWidth <= 0) return;
    const index = Math.round(contentOffsetX / bannerWidth);
    if (index !== currentBannerIndex) {
      setCurrentBannerIndex(index);
    }
  };

  // Handle banner press
  const handleBannerPress = (item: any) => {
    const params: Record<string, string> = {};

    if (item.category_id) {
      params.categoryId = item.category_id;
    }

    if (item.merchant_id) {
      params.merchantId = item.merchant_id;
    }

    // Only navigate if we have at least one filter
    if (Object.keys(params).length > 0) {
      router.push({
        pathname: "/SearchResults",
        params,
      });
    }
  };

  const bannerData = banners;

  const itemWidth = pageWidth || widthToDp(86.14);

  if (loading) {
    return (
      <View style={[styles.bannerContainer, { backgroundColor: BANNER_SURFACE }]}>
        <View style={styles.loadingContainer}>
          {/* You can add a loading indicator here */}
        </View>
      </View>
    );
  }

  // Hide banner if no banners are available
  if (banners.length === 0) {
    return null;
  }

  return (
    <View
      style={[styles.bannerContainer, { backgroundColor: BANNER_SURFACE }]}
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        if (nextWidth > 0 && nextWidth !== pageWidth) {
          setPageWidth(nextWidth);
        }
      }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        style={styles.scroller}
      >
        {bannerData.map((item: any) => {
          const hasNavigation = item.category_id || item.merchant_id;
          const slide = (
            <View style={[styles.bannerItem, { width: itemWidth }]}>
              {item.image ? (
                <BannerImage imageUrl={item.image} />
              ) : (
                <Image
                  source={imagePath.banner1}
                  style={styles.bannerImage}
                  contentFit="fill"
                />
              )}
            </View>
          );
          if (!hasNavigation) {
            return <View key={item.id}>{slide}</View>;
          }
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              onPress={() => handleBannerPress(item)}
            >
              {slide}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {showPagination && bannerData.length > 0 && (
        <View style={styles.paginationContainer}>
          {bannerData.map((_, index) => (
            <View
              key={index}
              style={[
                styles.paginationDot,
                {
                  backgroundColor:
                    index === currentBannerIndex
                      ? colors.primary
                      : colors.lightGray,
                },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    marginHorizontal: widthToDp(6.93),
    height: heightToDp(18.25),
    borderRadius: 11,
    overflow: "hidden",
    marginBottom: HOME_SECTION_GAP,
    position: "relative",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
    borderRadius: 11,
    backgroundColor: BANNER_SURFACE,
  },
  paginationContainer: {
    position: "absolute",
    bottom: heightToDp(2), // ~16px
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: widthToDp(2.13), // 8px
  },
  paginationDot: {
    width: widthToDp(1.6), // 6px
    height: widthToDp(1.6), // 6px
    borderRadius: widthToDp(0.8), // 3px
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scroller: {
    height: heightToDp(18.25),
  },
  flatListContent: {
    alignItems: "center",
  },
  bannerItem: {
    width: widthToDp(86.14),
    height: heightToDp(18.25),
    borderRadius: 11,
    overflow: "hidden",
    backgroundColor: BANNER_SURFACE,
  },
});
