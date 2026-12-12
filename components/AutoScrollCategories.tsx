import React, { useEffect, useRef } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { heightToDp, widthToDp } from "../constants/Responsive";
import CategoryCardWithImage from "./CategoryCardWithImage";

interface AutoScrollCategoriesProps {
  categories: any[];
  onCategoryPress: (categoryId: string, categoryName: string) => void;
}

export default function AutoScrollCategories({
  categories,
  onCategoryPress,
}: AutoScrollCategoriesProps) {
  const flatListRef = useRef<FlatList>(null);
  const scrollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (categories.length > 0) {
      // Start auto-scroll after a short delay
      const startAutoScroll = () => {
        scrollIntervalRef.current = setInterval(() => {
          flatListRef.current?.scrollToEnd({ animated: true });

          // Reset to beginning after reaching the end
          setTimeout(() => {
            flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
          }, 1000);
        }, 3000); // Auto-scroll every 3 seconds
      };

      // Start auto-scroll after 2 seconds
      const timeoutId = setTimeout(startAutoScroll, 2000);

      return () => {
        clearTimeout(timeoutId);
        if (scrollIntervalRef.current) {
          clearInterval(scrollIntervalRef.current);
        }
      };
    }
  }, [categories]);

  const renderCategoryCard = ({ item }: { item: any }) => (
    <CategoryCardWithImage
      item={item}
      onPress={(id, name) => onCategoryPress(id, name)}
    />
  );

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={categories}
        renderItem={renderCategoryCard}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
        style={styles.flatList}
        decelerationRate="fast"
        snapToInterval={widthToDp(46)} // Card width + margin
        snapToAlignment="start"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: heightToDp(17), // Slightly taller than card height
  },
  flatList: {
    flex: 1,
  },
  scrollContainer: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
  },
});
