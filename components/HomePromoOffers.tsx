import {
  formatPromoOfferLine,
  PromoCode,
} from "@/src/services/promoCodeService";
import { setPendingPromoCode } from "@/src/utils/pendingPromoCode";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  PixelRatio,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";

const AUTO_SCROLL_INTERVAL_MS = 3000;
const VISIBLE_CARDS = 3;
/** Shorter cards — ~3 fit comfortably without feeling tall */
const CARD_ASPECT_RATIO = 1.18;

const CARD_COLORS = ["#2E9E5A", "#5A48B8", "#C46A38"];

interface HomePromoOffersProps {
  promos: PromoCode[];
  loading?: boolean;
  autoScroll?: boolean;
}

function PromoOfferCard({
  promo,
  index,
  onPress,
  cardWidth,
  cardHeight,
  cardBorderRadius,
  headingFontSize,
  offerFontSize,
  subtitleFontSize,
  codeFontSize,
  shopFontSize,
}: {
  promo: PromoCode;
  index: number;
  onPress: () => void;
  cardWidth: number;
  cardHeight: number;
  cardBorderRadius: number;
  headingFontSize: number;
  offerFontSize: number;
  subtitleFontSize: number;
  codeFontSize: number;
  shopFontSize: number;
}) {
  const backgroundColor = CARD_COLORS[index % CARD_COLORS.length];
  const subtitle =
    promo.description?.trim() ||
    (promo.min_order_amount
      ? `On orders over ₹${promo.min_order_amount}`
      : "On your order");

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={{ width: cardWidth, height: cardHeight }}
    >
      <View
        style={[
          styles.card,
          {
            width: cardWidth,
            height: cardHeight,
            borderRadius: cardBorderRadius,
            backgroundColor,
          },
        ]}
      >
        <Text
          style={[styles.cardHeading, { fontSize: headingFontSize }]}
          numberOfLines={1}
        >
          {promo.title}
        </Text>

        <View style={styles.offerBlock}>
          <Text
            style={[
              styles.cardOffer,
              { fontSize: offerFontSize, lineHeight: offerFontSize * 1.15 },
            ]}
            numberOfLines={2}
          >
            {formatPromoOfferLine(promo)}
          </Text>
          <Text
            style={[styles.cardSubtitle, { fontSize: subtitleFontSize }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>

        <View style={styles.codeBox}>
          <Text
            style={[styles.codeText, { fontSize: codeFontSize }]}
            numberOfLines={1}
          >
            Code:{" "}
            <Text style={styles.codeValue}>{promo.code}</Text>
          </Text>
        </View>

        <View style={styles.shopRow}>
          <Text style={[styles.shopText, { fontSize: shopFontSize }]}>
            Shop Now
          </Text>
          <Ionicons name="arrow-forward" size={11} color="#FFFFFF" />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function HomePromoOffers({
  promos,
  loading = false,
  autoScroll = false,
}: HomePromoOffersProps) {
  const { width: screenWidth } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(0);
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);
  const autoScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );

  const horizontalPadding = PixelRatio.roundToNearestPixel(
    (screenWidth * 6.93) / 100
  );
  const cardGap = PixelRatio.roundToNearestPixel((screenWidth * 2.2) / 100);
  const cardWidth = PixelRatio.roundToNearestPixel(
    (screenWidth - horizontalPadding * 2 - cardGap * (VISIBLE_CARDS - 1)) /
      VISIBLE_CARDS
  );
  const cardHeight = PixelRatio.roundToNearestPixel(
    cardWidth * CARD_ASPECT_RATIO
  );
  const cardBorderRadius = PixelRatio.roundToNearestPixel(
    (screenWidth * 2.8) / 100
  );
  const scrollStep = cardWidth + cardGap;
  const listHeight = cardHeight + heightToDp(0.6);

  const headingFontSize = PixelRatio.roundToNearestPixel(
    Math.min((screenWidth * 2.45) / 100, cardWidth * 0.1)
  );
  const offerFontSize = PixelRatio.roundToNearestPixel(
    Math.min((screenWidth * 3.1) / 100, cardWidth * 0.125)
  );
  const subtitleFontSize = PixelRatio.roundToNearestPixel(
    Math.min((screenWidth * 2.05) / 100, cardWidth * 0.082)
  );
  const codeFontSize = PixelRatio.roundToNearestPixel(
    Math.min((screenWidth * 2.05) / 100, cardWidth * 0.085)
  );
  const shopFontSize = PixelRatio.roundToNearestPixel(
    Math.min((screenWidth * 2.25) / 100, cardWidth * 0.092)
  );

  const canAutoScroll = autoScroll && promos.length > 1;

  const maxScrollOffset = Math.max(
    0,
    promos.length * scrollStep - screenWidth + horizontalPadding * 2
  );

  const scrollBy = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(scrollX.current + delta, maxScrollOffset));
      scrollX.current = next;
      scrollRef.current?.scrollTo({ x: next, animated: true });
    },
    [maxScrollOffset]
  );

  const clearAutoScrollInterval = useCallback(() => {
    if (autoScrollIntervalRef.current) {
      clearInterval(autoScrollIntervalRef.current);
      autoScrollIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearAutoScrollInterval();

    if (!canAutoScroll || loading || autoScrollPaused) {
      return;
    }

    const timeoutId = setTimeout(() => {
      autoScrollIntervalRef.current = setInterval(() => {
        const atEnd = scrollX.current >= maxScrollOffset - 2;
        const next = atEnd ? 0 : scrollX.current + scrollStep;
        scrollX.current = next;
        scrollRef.current?.scrollTo({ x: next, animated: true });
      }, AUTO_SCROLL_INTERVAL_MS);
    }, 800);

    return () => {
      clearTimeout(timeoutId);
      clearAutoScrollInterval();
    };
  }, [
    canAutoScroll,
    loading,
    autoScrollPaused,
    maxScrollOffset,
    scrollStep,
    clearAutoScrollInterval,
  ]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollX.current = e.nativeEvent.contentOffset.x;
  }, []);

  const handleSelectPromo = useCallback(async (promo: PromoCode) => {
    await setPendingPromoCode(promo.code);
    Toast.show({
      type: "success",
      text1: "Promo saved",
      text2: `Code ${promo.code} applies at checkout`,
      visibilityTime: 2500,
    });
    router.push("/(tabs)/cart");
  }, []);

  if (!loading && promos.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Promo Codes / Offers For You</Text>

      <View style={[styles.carouselWrap, { height: listHeight }]}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => scrollBy(-scrollStep)}
          hitSlop={8}
          accessibilityLabel="Scroll offers left"
        >
          <Ionicons name="chevron-back" size={16} color="#555555" />
        </TouchableOpacity>

        {loading && promos.length === 0 ? (
          <View
            style={[
              styles.skeletonRow,
              {
                height: listHeight,
                paddingHorizontal: horizontalPadding,
                gap: cardGap,
              },
            ]}
          >
            {Array.from({ length: VISIBLE_CARDS }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.skeletonCard,
                  {
                    width: cardWidth,
                    height: cardHeight,
                    borderRadius: cardBorderRadius,
                  },
                ]}
              />
            ))}
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            style={{ height: listHeight }}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingHorizontal: horizontalPadding,
                gap: cardGap,
                minHeight: cardHeight,
              },
            ]}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onScrollBeginDrag={() => setAutoScrollPaused(true)}
            onScrollEndDrag={() => setAutoScrollPaused(false)}
            onMomentumScrollEnd={() => setAutoScrollPaused(false)}
          >
            {promos.map((promo, index) => (
              <PromoOfferCard
                key={promo.id ?? promo.code}
                promo={promo}
                index={index}
                cardWidth={cardWidth}
                cardHeight={cardHeight}
                cardBorderRadius={cardBorderRadius}
                headingFontSize={headingFontSize}
                offerFontSize={offerFontSize}
                subtitleFontSize={subtitleFontSize}
                codeFontSize={codeFontSize}
                shopFontSize={shopFontSize}
                onPress={() => handleSelectPromo(promo)}
              />
            ))}
          </ScrollView>
        )}

        <TouchableOpacity
          style={[styles.navButton, styles.navButtonRight]}
          onPress={() => scrollBy(scrollStep)}
          hitSlop={8}
          accessibilityLabel="Scroll offers right"
        >
          <Ionicons name="chevron-forward" size={16} color="#555555" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: HOME_SECTION_GAP,
  },
  sectionTitle: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(4.2),
    color: "#111111",
    paddingHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(1),
  },
  carouselWrap: {
    position: "relative",
  },
  navButton: {
    position: "absolute",
    left: widthToDp(1.2),
    top: "50%",
    marginTop: -14,
    zIndex: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E8E8",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 2,
  },
  navButtonRight: {
    left: undefined,
    right: widthToDp(1.2),
  },
  scrollContent: {
    alignItems: "center",
    paddingVertical: heightToDp(0.3),
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: heightToDp(0.3),
  },
  card: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(1.6),
    paddingTop: heightToDp(0.55),
    paddingBottom: heightToDp(0.5),
    overflow: "hidden",
  },
  cardHeading: {
    fontFamily: "Poppins",
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
    width: "100%",
  },
  offerBlock: {
    alignItems: "center",
    width: "100%",
    marginTop: heightToDp(0.15),
  },
  cardOffer: {
    fontFamily: "Poppins",
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  cardSubtitle: {
    fontFamily: "Poppins",
    fontWeight: "400",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
    marginTop: heightToDp(0.1),
  },
  codeBox: {
    alignSelf: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.9)",
    borderRadius: widthToDp(1.4),
    paddingHorizontal: widthToDp(1.6),
    paddingVertical: heightToDp(0.22),
    marginTop: heightToDp(0.2),
    maxWidth: "100%",
  },
  codeText: {
    fontFamily: "Poppins",
    fontWeight: "500",
    color: "#FFFFFF",
    textAlign: "center",
  },
  codeValue: {
    fontWeight: "700",
  },
  shopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: widthToDp(0.5),
    marginTop: heightToDp(0.15),
  },
  shopText: {
    fontFamily: "Poppins",
    fontWeight: "600",
    color: "#FFFFFF",
  },
  skeletonCard: {
    backgroundColor: "#EDEDED",
  },
});
