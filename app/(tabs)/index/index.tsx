import SearchBar from "@/components/SearchBar";
import Banner from "../../../components/Banner";
import SearchModal from "../../../components/SearchModal";
import { BannerSkeleton } from "../../../components/skeletons";

import { imagePath } from "@/assets/images/imagepath";
import HomeQuickDealBadges from "@/components/HomeQuickDealBadges";
import HomeStaticBanners, {
  HomeStackedPromoBanners,
} from "@/components/HomeStaticBanners";
import HomePromoOffers from "@/components/HomePromoOffers";
import HomepageSectionAnchor from "@/components/HomepageSectionAnchor";
import HomepageSectionRenderer from "@/components/HomepageSectionRenderer";
import {
  HomepageSectionsProvider,
  useHomepageSectionsContextOptional,
} from "@/components/HomepageSectionsProvider";
import PromotionSectionGrid from "@/components/PromotionSectionGrid";
import { useActivePromoCodes } from "@/hooks/useActivePromoCodes";
import { useBanners } from "@/hooks/useBanners";
import { useHomeAdBanners } from "@/hooks/useHomeAdBanners";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildSectionTreeNodes } from "../../../utils/homepageSectionPlacement";
import { HomepageSection } from "../../../src/types/homepageSections";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "../../../constants/Colors";
import { heightToDp, widthToDp } from "../../../constants/Responsive";
import { useColorScheme } from "../../../hooks/useColorScheme";
import { useBootstrapDeviceLocation } from "../../../hooks/useBootstrapDeviceLocation";
import { usePromotionSections } from "../../../hooks/usePromotionSections";
import { useUserProfile } from "../../../hooks/useUserProfile";
import { displayLocationText } from "../../../src/slices/userLocationSlice";
import { useAppSelector } from "../../../src/store/hooks";
import { clearSectionProductIdCache } from "../../../src/utils/sectionProductIds";

const HEADER_CREAM = "#F2EEE1";
const HEADER_FADE_STEPS = [
  "rgba(242,238,225,1)",
  "rgba(242,238,225,0.88)",
  "rgba(242,238,225,0.74)",
  "rgba(242,238,225,0.58)",
  "rgba(242,238,225,0.42)",
  "rgba(242,238,225,0.28)",
  "rgba(242,238,225,0.16)",
  "rgba(242,238,225,0.08)",
  "rgba(242,238,225,0.03)",
  "rgba(242,238,225,0)",
];

export default function HomeScreen() {
  return (
    <HomepageSectionsProvider>
      <HomeScreenContent />
    </HomepageSectionsProvider>
  );
}

function HomeScreenContent() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();
  // GPS is applied once on app open via this hook; do not re-call on focus/PTR
  // or a manually chosen location will be overwritten.
  useBootstrapDeviceLocation();

  const locationAddress = useAppSelector((state) =>
    displayLocationText(state.userLocation),
  );
  const locationPincode = useAppSelector(
    (state) => state.userLocation.pincode,
  );

  const {
    banners,
    loading,
    initialLoadSettled: bannersSettled,
    refetchBanners,
  } = useBanners();

  const {
    topStrip: homeAdTopStrip,
    stackedPromo: homeAdStackedPromo,
    loading: homeAdsLoading,
    refetch: refetchHomeAdBanners,
  } = useHomeAdBanners();

  // Use the user profile hook to get user data
  const {
    user,
    userProfile,
    isAuthenticated,
    isGuest,
    hasRealSession,
    fetchProfile,
    loading: authLoading,
  } = useUserProfile();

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

  // Use the promotion sections hook
  const {
    sections: promotionSections,
    spotlightAutoScroll,
    loading: promotionSectionsLoading,
    initialLoadSettled: spotlightSettled,
    refetchPromotionSections,
  } = usePromotionSections();

  const {
    promos: activePromoCodes,
    promoOffersAutoScroll,
    loading: activePromoCodesLoading,
    refetch: refetchActivePromoCodes,
  } = useActivePromoCodes();

  const homepageSectionsContext = useHomepageSectionsContextOptional();
  const refetchFirstPage = homepageSectionsContext?.refetchFirstPage ?? (async () => {});
  const loadMoreSections = homepageSectionsContext?.loadMoreSections ?? (() => {});
  const hasMoreSections = homepageSectionsContext?.hasMore ?? false;
  const isLoadingMoreSections = homepageSectionsContext?.isLoadingMore ?? false;
  const homepageSettled = homepageSectionsContext?.initialLoadSettled ?? false;
  const normalizedHomepageSections =
    homepageSectionsContext?.normalizedSections ?? [];

  const homeSourcesReady =
    homepageSettled &&
    bannersSettled &&
    spotlightSettled &&
    !homeAdsLoading &&
    !activePromoCodesLoading;

  const [homeBodyReady, setHomeBodyReady] = useState(false);

  useEffect(() => {
    if (homeBodyReady || !homeSourcesReady) return;
    setHomeBodyReady(true);
  }, [homeBodyReady, homeSourcesReady]);

  useEffect(() => {
    const timer = setTimeout(() => setHomeBodyReady(true), 12000);
    return () => clearTimeout(timer);
  }, []);

  // Bottom feed only — mid-page anchors live in the list header and come on page 1.
  const feedSections = useMemo(
    () => buildSectionTreeNodes(normalizedHomepageSections, "end_of_feed"),
    [normalizedHomepageSections],
  );

  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [quickDealRefreshKey, setQuickDealRefreshKey] = useState(0);

  const showFeedLoading =
    !refreshing && (hasMoreSections || isLoadingMoreSections);

  const nearEndRef = useRef(false);
  const loadingMoreRef = useRef(false);

  const requestNextPage = useCallback(() => {
    if (!homeBodyReady) return;
    if (loadingMoreRef.current || isLoadingMoreSections || !hasMoreSections) {
      return;
    }
    loadingMoreRef.current = true;
    nearEndRef.current = true;
    loadMoreSections();
  }, [homeBodyReady, hasMoreSections, isLoadingMoreSections, loadMoreSections]);

  useEffect(() => {
    if (isLoadingMoreSections) return;
    loadingMoreRef.current = false;
    if (!nearEndRef.current || !hasMoreSections) return;
    requestNextPage();
  }, [hasMoreSections, isLoadingMoreSections, requestNextPage]);

  const handleEndReached = useCallback(() => {
    nearEndRef.current = true;
    requestNextPage();
  }, [requestNextPage]);

  // Reload urgent badges after location changes
  useEffect(() => {
    setQuickDealRefreshKey((key) => key + 1);
  }, [locationAddress, locationPincode]);

  // Redirect merchants to dashboard - this is a customer-only screen
  useEffect(() => {
    if (!authLoading && isMerchant) {
      router.replace("/(tabs)/dashboard");
    }
  }, [authLoading, isMerchant]);

  const handleSearchBarPress = () => {
    setSearchModalVisible(true);
  };

  const handleSearchModalClose = () => {
    setSearchModalVisible(false);
  };

  const handleSearch = (query: string) => {
    console.log("Searching for:", query);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // Drop cached urgent/section product IDs so listings refetch fresh catalogs
      clearSectionProductIdCache();
      setQuickDealRefreshKey((key) => key + 1);

      // Banners, offers, and profile update in the background. The spinner
      // follows the home feed only, and never sits longer than a few seconds
      // once that request has already returned.
      void Promise.resolve(refetchBanners());
      void Promise.resolve(refetchPromotionSections());
      void Promise.resolve(refetchActivePromoCodes());
      void Promise.resolve(refetchHomeAdBanners());
      if (hasRealSession) {
        fetchProfile().catch((error) => {
          console.warn("Profile refresh skipped/failed:", error);
        });
      }

      await Promise.race([
        Promise.resolve(refetchFirstPage()),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch (error) {
      console.error("Error refreshing data:", error);
    } finally {
      setRefreshing(false);
    }
  };

  // Don't render if not authenticated (will redirect)
  // Allow page to render with cached data while auth check completes in background
  if (!authLoading && !isAuthenticated) {
    return null;
  }

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={[styles.container, { backgroundColor: "#FFFFFF" }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={HEADER_CREAM} />

      <FlatList
        data={homeBodyReady ? feedSections : []}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={handleEndReached}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } =
            event.nativeEvent;
          const distanceFromEnd =
            contentSize.height - (contentOffset.y + layoutMeasurement.height);
          const nearEnd = distanceFromEnd < layoutMeasurement.height * 0.75;
          nearEndRef.current = nearEnd;
          if (nearEnd) requestNextPage();
        }}
        scrollEventThrottle={16}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="always"
        removeClippedSubviews={false}
        ListHeaderComponent={
          <View>
            <View
              pointerEvents="none"
              style={[
                styles.headerWash,
                { height: insets.top + heightToDp(42) },
              ]}
            >
              <View
                style={[
                  styles.headerWashSolid,
                  { height: insets.top + heightToDp(24) },
                ]}
              />
              <View style={styles.headerWashFade}>
                {HEADER_FADE_STEPS.map((color, index) => (
                  <View
                    key={index}
                    style={[
                      styles.headerFadeStep,
                      { backgroundColor: color },
                    ]}
                  />
                ))}
              </View>
            </View>

            <View style={{ paddingTop: insets.top }}>
              <HomeQuickDealBadges refreshKey={quickDealRefreshKey} />
              <HomepageSectionAnchor anchor="after_quick_deals" />

              <View style={styles.topBar}>
                <TouchableOpacity
                  style={styles.locationRow}
                  onPress={() => router.push("/selectLocation")}
                  activeOpacity={0.7}
                >
                  <Image
                    source={imagePath.locationFillIcon}
                    style={styles.locationPin}
                  />
                  <View style={styles.locationTextWrap}>
                    <Text style={styles.locationLabel}>Location</Text>
                    <View style={styles.locationValueRow}>
                      <Text
                        style={styles.locationText}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {locationAddress || "Srinagar"}
                      </Text>
                      <Text style={styles.locationCaret}>▾</Text>
                    </View>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.notificationButton}
                  onPress={() => router.push("/NotificationScreen")}
                >
                  <Image
                    source={imagePath.notificationIcon}
                    style={styles.notificationIcon}
                  />
                </TouchableOpacity>
              </View>

              <SearchBar
                variant="home"
                placeholder="Find your favorite items"
                onPress={handleSearchBarPress}
                onSearch={() => {}}
                value=""
                onChangeText={() => {}}
              />
              {homeBodyReady ? (
                <>
                  <HomepageSectionAnchor anchor="after_search" />

                  <HomeStaticBanners banners={homeAdTopStrip} />

                  {loading && (!banners || banners.length === 0) ? (
                    <BannerSkeleton />
                  ) : banners?.length > 0 ? (
                    <Banner />
                  ) : null}
                  <HomepageSectionAnchor anchor="after_top_ad_strip" />
                  <HomepageSectionAnchor anchor="after_main_banner" />

                  <HomeStackedPromoBanners banners={homeAdStackedPromo} />
                  <HomepageSectionAnchor anchor="after_stacked_ads" />
                </>
              ) : (
                <View style={styles.homeLoadingBlock}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text
                    style={[
                      styles.feedLoadingText,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Loading something for you…
                  </Text>
                </View>
              )}
            </View>

            {homeBodyReady ? (
              <>
                <HomePromoOffers
                  promos={activePromoCodes}
                  loading={activePromoCodesLoading}
                  autoScroll={promoOffersAutoScroll}
                />
                <HomepageSectionAnchor anchor="after_promo_offers" />

                {promotionSectionsLoading ||
                (promotionSections && promotionSections.length > 0) ? (
                  <PromotionSectionGrid
                    sections={promotionSections || []}
                    loading={
                      promotionSectionsLoading && promotionSections.length === 0
                    }
                    autoScroll={spotlightAutoScroll}
                  />
                ) : null}
                <HomepageSectionAnchor anchor="after_spotlight" />
              </>
            ) : null}
          </View>
        }
        ListFooterComponent={
          homeBodyReady && showFeedLoading ? (
            <View
              style={styles.feedLoadingBlock}
              onLayout={() => {
                nearEndRef.current = true;
                requestNextPage();
              }}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <Text
                style={[
                  styles.feedLoadingText,
                  { color: colors.secondaryText },
                ]}
              >
                Loading more for you…
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }: { item: HomepageSection }) => (
          <HomepageSectionRenderer section={item} />
        )}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === "android"}
        maxToRenderPerBatch={5}
        windowSize={10}
        initialNumToRender={3}
        scrollEnabled={true}
        nestedScrollEnabled={true}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={{ paddingBottom: heightToDp(10) }}
      />

      {/* Search Modal - only mount when open to avoid Redux subscriptions when closed */}
      {searchModalVisible && (
        <SearchModal
          visible={true}
          onClose={handleSearchModalClose}
          onSearch={handleSearch}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  headerWashSolid: {
    backgroundColor: HEADER_CREAM,
  },
  headerWashFade: {
    flex: 1,
  },
  headerFadeStep: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(6.93),
    paddingTop: heightToDp(0.5),
    paddingBottom: heightToDp(0.5),
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.13),
    flex: 1,
    minWidth: 0,
    marginRight: widthToDp(3),
  },
  locationTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  locationPin: {
    width: widthToDp(4.27),
    height: widthToDp(5.47),
  },
  locationValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.07),
    minWidth: 0,
    flex: 1,
  },
  locationCaret: {
    fontSize: widthToDp(2.67),
    color: "#323135",
    flexShrink: 0,
  },
  locationContainer: {
    flexDirection: "column",
  },
  locationLabel: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 17,
  },
  locationText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  userTypeText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 17,
    marginTop: heightToDp(0.25), // 2px
  },
  notificationButton: {
    width: widthToDp(11.73), // 44px
    height: widthToDp(11.73), // 44px
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  notificationIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  testNotifBtn: {
    alignSelf: "flex-start",
    marginHorizontal: widthToDp(5.33),
    marginBottom: heightToDp(1),
    paddingVertical: heightToDp(1.2),
    paddingHorizontal: widthToDp(3.73),
    borderRadius: 8,
  },
  testNotifText: {
    fontSize: widthToDp(3.2),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  searchBar: {
    marginHorizontal: widthToDp(5.33), // 20px
    marginBottom: heightToDp(2), // ~16px
    paddingHorizontal: widthToDp(4.27), // 16px
    paddingVertical: heightToDp(1.5), // 12px
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  searchContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(3.2), // 12px
  },
  searchIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  micIcon: {
    width: widthToDp(4.5), // 20px
    height: widthToDp(4.5), // 20px
    resizeMode: "contain",
  },
  searchPlaceholder: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 17,
    width: widthToDp(55),
  },
  bannerContainer: {
    marginHorizontal: widthToDp(5.33), // 20px
    height: heightToDp(18.75), // 150px
    borderRadius: 8,
    overflow: "hidden",
    marginBottom: heightToDp(2), // ~16px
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
  productsFlatList: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingBottom: heightToDp(4), // ~32px
  },
  productRow: {
    justifyContent: "space-between",
    marginBottom: heightToDp(2), // ~16px
    marginHorizontal: widthToDp(3.47),
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: heightToDp(8), // ~64px
  },
  emptyStateText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  productsLoadingContainer: {
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
    alignItems: "center",
  },
  productsLoadingText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  loadMoreContainer: {
    alignItems: "center",
    paddingVertical: heightToDp(3), // ~24px
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  loadMoreButton: {
    paddingVertical: heightToDp(1.5), // ~12px
    paddingHorizontal: widthToDp(8), // 30px
    borderRadius: 8,
    marginBottom: heightToDp(1), // ~8px
  },
  loadMoreText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  productsCountText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    textAlign: "center",
  },
  loadMoreFooterSpacer: {
    height: heightToDp(2),
  },
  homeLoadingBlock: {
    minHeight: heightToDp(36),
    alignItems: "center",
    justifyContent: "center",
    gap: heightToDp(1.5),
  },
  feedLoadingBlock: {
    paddingVertical: heightToDp(4),
    paddingHorizontal: widthToDp(5.33),
    alignItems: "center",
    justifyContent: "center",
    gap: heightToDp(1),
    minHeight: heightToDp(18),
  },
  feedLoadingText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    fontWeight: "500",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
