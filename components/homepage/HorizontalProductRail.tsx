import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { heightToDp, width, widthToDp } from "@/constants/Responsive";

const AUTO_SCROLL_INTERVAL_MS = 3000;
const HOME_CARD_WIDTH = width * (156 / 375);
const DEFAULT_GAP = width * (5.42 / 375);

type HorizontalProductRailProps<T> = {
  data: T[];
  keyExtractor: (item: T) => string;
  renderItem: (info: { item: T; index: number }) => React.ReactElement | null;
  autoScroll?: boolean;
  contentContainerStyle?: ViewStyle;
  itemGap?: number;
  cardWidth?: number;
};

export default function HorizontalProductRail<T>({
  data,
  keyExtractor,
  renderItem,
  autoScroll = true,
  contentContainerStyle,
  itemGap = DEFAULT_GAP,
  cardWidth = HOME_CARD_WIDTH,
}: HorizontalProductRailProps<T>) {
  const listRef = useRef<FlatList<T>>(null);
  const scrollX = useRef(0);
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);
  const autoScrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const scrollStep = cardWidth + itemGap;
  const canNavigate = data.length > 1;
  const canAutoScroll = autoScroll && canNavigate;

  const maxScrollOffset = Math.max(
    0,
    data.length * scrollStep - width + widthToDp(6.93) * 2,
  );

  const scrollBy = useCallback(
    (delta: number) => {
      const next = Math.max(
        0,
        Math.min(scrollX.current + delta, maxScrollOffset),
      );
      scrollX.current = next;
      listRef.current?.scrollToOffset({ offset: next, animated: true });
    },
    [maxScrollOffset],
  );

  const clearAutoScrollInterval = useCallback(() => {
    if (autoScrollIntervalRef.current) {
      clearInterval(autoScrollIntervalRef.current);
      autoScrollIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearAutoScrollInterval();
    if (!canAutoScroll || autoScrollPaused) {
      return;
    }

    const timeoutId = setTimeout(() => {
      autoScrollIntervalRef.current = setInterval(() => {
        const atEnd = scrollX.current >= maxScrollOffset - 2;
        const next = atEnd ? 0 : scrollX.current + scrollStep;
        scrollX.current = next;
        listRef.current?.scrollToOffset({ offset: next, animated: true });
      }, AUTO_SCROLL_INTERVAL_MS);
    }, 800);

    return () => {
      clearTimeout(timeoutId);
      clearAutoScrollInterval();
    };
  }, [
    canAutoScroll,
    autoScrollPaused,
    maxScrollOffset,
    scrollStep,
    clearAutoScrollInterval,
  ]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollX.current = e.nativeEvent.contentOffset.x;
  }, []);

  if (data.length === 0) {
    return null;
  }

  return (
    <View style={styles.carouselWrap}>
      {canNavigate ? (
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => scrollBy(-scrollStep)}
          hitSlop={8}
          accessibilityLabel="Scroll products left"
        >
          <Ionicons name="chevron-back" size={16} color="#555555" />
        </TouchableOpacity>
      ) : null}

      <FlatList
        ref={listRef}
        data={data}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={contentContainerStyle}
        ItemSeparatorComponent={() => <View style={{ width: itemGap }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => setAutoScrollPaused(true)}
        onScrollEndDrag={() => setAutoScrollPaused(false)}
        onMomentumScrollEnd={() => setAutoScrollPaused(false)}
      />

      {canNavigate ? (
        <TouchableOpacity
          style={[styles.navButton, styles.navButtonRight]}
          onPress={() => scrollBy(scrollStep)}
          hitSlop={8}
          accessibilityLabel="Scroll products right"
        >
          <Ionicons name="chevron-forward" size={16} color="#555555" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
