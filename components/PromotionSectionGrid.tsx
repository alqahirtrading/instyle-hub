import { router } from "expo-router";
import RemoteImage from "./RemoteImage";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { HOME_SECTION_GAP } from "../constants/homepageSpacing";
import { PromotionSection } from "../src/types/promotionSections";

interface PromotionSectionGridProps {
  sections: PromotionSection[];
  loading?: boolean;
  autoScroll?: boolean;
}

const AUTO_SCROLL_INTERVAL_MS = 2000;
/**
 * Spotlight creatives are portrait banners with edge text. Show ~2 cards
 * (with a peek of the next) so artwork isn't squeezed into a 1/3-width crop.
 * Card aspect matches common ~3:4 uploads; contentFit="contain" keeps
 * the full creative visible if ratios differ slightly.
 */
const VISIBLE_CARDS = 2.15;
const CARD_ASPECT_RATIO = 4 / 3;

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

/** Stable Unsplash photos — food / grocery / lifestyle */
const SPOTLIGHT_UNSPLASH = {
  chicken: unsplash("photo-1604503468506-a8da13d82791"),
  meat: unsplash("photo-1607623814075-e51df1bdc82f"),
  dairy: unsplash("photo-1628088062854-d1870b4553da"),
  bread: unsplash("photo-1509440159596-0249088772ff"),
  eggs: unsplash("photo-1582722872445-44dc5f7e3c8f"),
  produce: unsplash("photo-1540420773420-3366772f4999"),
  grocery: unsplash("photo-1542838132-92c53300491e"),
  fashion: unsplash("photo-1445205170230-053b83016050"),
  beauty: unsplash("photo-1596462502278-27bfdc403348"),
  jewelry: unsplash("photo-1515562141207-7a88fb7ce338"),
  general: [
    unsplash("photo-1542838132-92c53300491e"),
    unsplash("photo-1488459716781-31db52582fe9"),
    unsplash("photo-1604719312566-8912e9227c6a"),
    unsplash("photo-1578916171728-46686eac8d58"),
    unsplash("photo-1556910103-1c02745aae4d"),
    unsplash("photo-1506617420156-8e4536973570"),
  ],
};

function hashKey(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function unsplashFallbackFor(title: string, sectionId: string, index: number) {
  const t = (title || "").toLowerCase();

  if (/(chicken|mutton|meat|poultry|fish|seafood)/.test(t)) {
    return /(chicken|poultry)/.test(t)
      ? SPOTLIGHT_UNSPLASH.chicken
      : SPOTLIGHT_UNSPLASH.meat;
  }
  if (/(dairy|milk|cheese|butter)/.test(t)) return SPOTLIGHT_UNSPLASH.dairy;
  if (/(bread|bakery)/.test(t)) return SPOTLIGHT_UNSPLASH.bread;
  if (/(egg)/.test(t)) return SPOTLIGHT_UNSPLASH.eggs;
  if (/(diary)/.test(t)) return SPOTLIGHT_UNSPLASH.dairy;
  if (/(fruit|veg|produce|salad)/.test(t)) return SPOTLIGHT_UNSPLASH.produce;
  if (/(grocery|supermarket|kirana)/.test(t)) return SPOTLIGHT_UNSPLASH.grocery;
  if (/(fashion|cloth|apparel|wear)/.test(t)) return SPOTLIGHT_UNSPLASH.fashion;
  if (/(beauty|cosmetic|makeup)/.test(t)) return SPOTLIGHT_UNSPLASH.beauty;
  if (/(jewel|gold|ornament)/.test(t)) return SPOTLIGHT_UNSPLASH.jewelry;

  const list = SPOTLIGHT_UNSPLASH.general;
  return list[hashKey(`${sectionId}-${index}`) % list.length];
}

function SpotlightImage({
  imageUrl,
  sectionId,
  title,
  index,
  width,
  height,
}: {
  imageUrl?: string;
  sectionId: string;
  title: string;
  index: number;
  width: number;
  height: number;
}) {
  const fallbackUri = useMemo(
    () => unsplashFallbackFor(title, sectionId, index),
    [title, sectionId, index],
  );
  const raw = imageUrl?.trim() || "";
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [raw]);

  if (!raw || failed) {
    return (
      <RemoteImage
        uri={fallbackUri}
        style={{ width, height }}
        contentFit="contain"
        contentPosition="center"
        transition={150}
        thumb={false}
        recyclingKey={`${sectionId}-fallback`}
      />
    );
  }

  const dpr = PixelRatio.get();
  return (
    <RemoteImage
      uri={raw}
      style={{ width, height }}
      contentFit="contain"
      contentPosition="center"
      transition={150}
      recyclingKey={sectionId}
      thumb={{
        width: Math.round(width * dpr),
        height: Math.round(height * dpr),
        quality: 80,
        resize: "contain",
      }}
      onExhausted={() => setFailed(true)}
    />
  );
}

export default function PromotionSectionGrid({
  sections,
  loading = false,
  autoScroll = false,
}: PromotionSectionGridProps) {
  const { width: screenWidth } = useWindowDimensions();
  const listRef = useRef<FlatList<PromotionSection>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);
  const autoScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const horizontalPadding = widthToDp(6.93);
  const cardGap = widthToDp(2.5);
  const cardWidth = PixelRatio.roundToNearestPixel(
    (screenWidth - horizontalPadding * 2 - cardGap * (VISIBLE_CARDS - 1)) /
      VISIBLE_CARDS,
  );
  const cardHeight = PixelRatio.roundToNearestPixel(
    cardWidth * CARD_ASPECT_RATIO,
  );
  const cardBorderRadius = PixelRatio.roundToNearestPixel(
    (screenWidth * 3.2) / 100,
  );
  const snapInterval = cardWidth + cardGap;

  const canAutoScroll = autoScroll && sections.length > 1;

  const handleSectionPress = (section: PromotionSection) => {
    router.push({
      pathname: "/SearchResults",
      params: {
        promotionSectionId: section.id,
        searchQuery: section.title,
      },
    });
  };

  const scrollToCardIndex = useCallback(
    (index: number, animated = true) => {
      if (sections.length === 0) return;
      const clampedIndex = Math.max(0, Math.min(index, sections.length - 1));
      listRef.current?.scrollToIndex({
        index: clampedIndex,
        animated,
      });
      setActiveIndex(clampedIndex);
    },
    [sections.length],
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
        setActiveIndex((current) => {
          const nextIndex = current >= sections.length - 1 ? 0 : current + 1;
          listRef.current?.scrollToIndex({
            index: nextIndex,
            animated: true,
          });
          return nextIndex;
        });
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
    sections.length,
    clearAutoScrollInterval,
  ]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / snapInterval);
      if (index >= 0 && index < sections.length) {
        setActiveIndex(index);
      }
    },
    [snapInterval, sections.length],
  );

  const renderSectionCard = useCallback(
    ({ item, index }: { item: PromotionSection; index: number }) => (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => handleSectionPress(item)}
        style={[
          styles.card,
          {
            width: cardWidth,
            height: cardHeight,
            borderRadius: cardBorderRadius,
            marginRight: index === sections.length - 1 ? 0 : cardGap,
          },
        ]}
      >
        <SpotlightImage
          imageUrl={item.image}
          sectionId={item.id}
          title={item.title}
          index={index}
          width={cardWidth}
          height={cardHeight}
        />
      </TouchableOpacity>
    ),
    [
      cardBorderRadius,
      cardGap,
      cardHeight,
      cardWidth,
      sections.length,
    ],
  );

  if (loading && sections.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>In the spotlight</Text>
        <View
          style={[
            styles.listContent,
            { paddingHorizontal: horizontalPadding, gap: cardGap },
          ]}
        >
          {Array.from({ length: 3 }).map((_, index) => (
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
      </View>
    );
  }

  if (sections.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>In the spotlight</Text>
      <FlatList
        ref={listRef}
        data={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderSectionCard}
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        snapToInterval={snapInterval}
        decelerationRate="fast"
        snapToAlignment="start"
        onScroll={onScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => setAutoScrollPaused(true)}
        onScrollEndDrag={() => setAutoScrollPaused(false)}
        onMomentumScrollEnd={() => setAutoScrollPaused(false)}
        onScrollToIndexFailed={(info) => {
          setTimeout(() => {
            scrollToCardIndex(Math.min(info.index, sections.length - 1), false);
          }, 100);
        }}
        getItemLayout={(_, index) => ({
          length: snapInterval,
          offset: snapInterval * index,
          index,
        })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: HOME_SECTION_GAP,
  },
  heading: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(4.4),
    color: "#000",
    letterSpacing: 0.2,
    paddingHorizontal: widthToDp(6.93),
    marginBottom: heightToDp(2.2),
  },
  listContent: {
    alignItems: "flex-start",
  },
  card: {
    overflow: "hidden",
    backgroundColor: "#F4F4F4",
    alignItems: "center",
    justifyContent: "center",
  },
  skeletonCard: {
    backgroundColor: "#EDEDED",
  },
});
