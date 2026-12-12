import { imagePath } from "@/assets/images/imagepath";
import { Image } from "expo-image";
import RemoteImage from "./RemoteImage";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import { useColorScheme } from "../hooks/useColorScheme";
import { HomepageSection } from "../hooks/useHomepageSections";
import { navigateHomepageViewAll } from "../src/utils/homepageViewAllParams";
import { pushOnce } from "../src/utils/navigateOnce";
import ViewAllButton from "./ViewAllButton";

interface HomepageBannerSectionProps {
  section: HomepageSection;
}

export default function HomepageBannerSection({
  section,
}: HomepageBannerSectionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const autoScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );

  // Get banner images from banner_images array or fallback to image
  const bannerImages =
    section.banner_images && section.banner_images.length > 0
      ? section.banner_images
      : section.image
      ? [section.image]
      : [];

  // Auto-rotate banners every 3 seconds
  useEffect(() => {
    if (bannerImages.length > 1) {
      autoScrollIntervalRef.current = setInterval(() => {
        let nextIndex = 0;
        setCurrentBannerIndex((prevIndex) => {
          nextIndex = (prevIndex + 1) % bannerImages.length;
          return nextIndex;
        });
        try {
          flatListRef.current?.scrollToIndex({
            index: nextIndex,
            animated: true,
          });
        } catch (error) {
        }
      }, 3000);

      return () => {
        if (autoScrollIntervalRef.current) {
          clearInterval(autoScrollIntervalRef.current);
        }
      };
    }
  }, [bannerImages.length, currentBannerIndex]);

  // Handle manual scroll
  const handleScroll = (event: any) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    // Use consistent banner width calculation - should match getItemLayout
    const bannerWidth = widthToDp(86.14);
    const index = Math.round(contentOffsetX / bannerWidth);
    setCurrentBannerIndex(index);
  };

  // Handle view all press
  const handleViewAll = () => {
    navigateHomepageViewAll(section);
  };

  // Handle banner press - navigate based on merchant_id or category_id
  const handleBannerPress = (imageUrl: string, index: number) => {
    const params: Record<string, string> = {};

    if (section.category_id) {
      params.categoryId = section.category_id;
    }

    if (section.merchant_id) {
      params.merchantId = section.merchant_id;
    }

    // Only navigate if we have at least one filter
    if (Object.keys(params).length > 0) {
      pushOnce(router, {
        pathname: "/SearchResults",
        params,
      });
    }
  };

  // Hide banner if no images are available
  if (bannerImages.length === 0) {
    return null;
  }

  const renderBannerItem = ({
    item,
    index,
  }: {
    item: string;
    index: number;
  }) => {
    const hasNavigation = section.category_id || section.merchant_id;

    const bannerContent = (
      <View style={styles.bannerItem}>
        {item ? (
          <RemoteImage
            uri={item}
            style={styles.bannerImage}
            contentFit="cover"
            recyclingKey={`${section.id}-${index}`}
            thumb={{ quality: 75 }}
          />
        ) : (
          <Image
            source={imagePath.banner1}
            style={styles.bannerImage}
            contentFit="cover"
          />
        )}
      </View>
    );

    if (hasNavigation) {
      return (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleBannerPress(item, index)}
        >
          {bannerContent}
        </TouchableOpacity>
      );
    }

    return bannerContent;
  };

  return (
    <View style={styles.container}>
      {/* Header with title and View All button */}
      {(section.title || section.products.length > 0) && (
        <View style={styles.header}>
          {/* {section.title && (
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              {section.title}
            </Text>
          )} */}
          {section.products.length > 0 && (
            <ViewAllButton
              variant="text"
              onPress={handleViewAll}
              accessibilityLabel={`View all ${section.title}`}
              textStyle={[styles.viewAllText, { color: colors.primary }]}
            />
          )}
        </View>
      )}

      {/* Banner Carousel */}
      <View style={[styles.bannerContainer, { backgroundColor: colors.gray }]}>
        <FlatList
          ref={flatListRef}
          data={bannerImages}
          renderItem={renderBannerItem}
          keyExtractor={(item, index) => `${section.id}-banner-${index}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          style={styles.flatList}
          contentContainerStyle={styles.flatListContent}
          getItemLayout={(data, index) => {
            try {
              const safeIndex = Math.max(
                0,
                Math.min(index, bannerImages.length - 1)
              );
              const bannerWidth = widthToDp(86.14);
              const offset = bannerWidth * safeIndex;
              return {
                length: bannerWidth,
                offset,
                index: safeIndex,
              };
            } catch (error) {
              const defaultWidth = widthToDp(86.14);
              return {
                length: defaultWidth,
                offset: defaultWidth * Math.max(0, index),
                index: Math.max(0, index),
              };
            }
          }}
          onScrollToIndexFailed={(info) => {
            // Fallback: scroll to the closest valid index
            const wait = new Promise((resolve) => setTimeout(resolve, 500));
            wait.then(() => {
              flatListRef.current?.scrollToIndex({
                index: info.index,
                animated: true,
              });
            });
          }}
        />
        {bannerImages.length > 1 && (
          <View style={styles.paginationContainer}>
            {bannerImages.map((_, index) => (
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: HOME_SECTION_GAP,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(1.5), // ~12px
  },
  sectionTitle: {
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
  bannerContainer: {
    marginHorizontal: widthToDp(6.93),
    height: heightToDp(18.25),
    borderRadius: 11,
    overflow: "hidden",
    position: "relative",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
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
  flatList: {
    flex: 1,
  },
  flatListContent: {
    alignItems: "center",
  },
  bannerItem: {
    width: widthToDp(86.14),
    height: heightToDp(18.25),
    borderRadius: 11,
    overflow: "hidden",
  },
});
