import { router } from "expo-router";
import React from "react";
import RemoteImage from "./RemoteImage";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { Category } from "../src/types/categories";

interface HomeCategoryGridProps {
  categories: Category[];
  loading?: boolean;
}

const PLACEHOLDER_URI = "https://via.placeholder.com/200";
const MAX_ITEMS = 8;

export default function HomeCategoryGrid({
  categories,
  loading = false,
}: HomeCategoryGridProps) {
  const items = categories.slice(0, MAX_ITEMS);

  if (!loading && items.length === 0) {
    return null;
  }

  const handlePress = (category: Category) => {
    router.push({
      pathname: "/subcategories",
      params: {
        categoryId: category.id,
        categoryName: category.name,
      },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Categories</Text>
        <TouchableOpacity
          onPress={() => router.push("/allCategories")}
          activeOpacity={0.8}
          style={styles.viewAll}
        >
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.grid}>
        {(loading && items.length === 0 ? Array.from({ length: 4 }) : items).map(
          (item, index) => {
            if (!item || typeof item === "number") {
              return <View key={`skeleton-${index}`} style={styles.tile} />;
            }
            const category = item as Category;
            const imageUrl = category.image?.trim() || PLACEHOLDER_URI;
            return (
              <TouchableOpacity
                key={category.id}
                style={styles.tile}
                onPress={() => handlePress(category)}
                activeOpacity={0.8}
              >
                <View style={styles.imageWrap}>
                  <RemoteImage
                    uri={imageUrl}
                    style={styles.image}
                    contentFit="cover"
                    recyclingKey={category.id}
                    thumb={
                      category.image
                        ? { quality: 70 }
                        : false
                    }
                  />
                </View>
                <Text style={styles.label} numberOfLines={2}>
                  {category.name}
                </Text>
              </TouchableOpacity>
            );
          },
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: heightToDp(1),
    marginBottom: heightToDp(2),
    paddingHorizontal: widthToDp(6.93),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(1.5),
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "600",
    fontSize: widthToDp(3.73),
    color: "#000",
    letterSpacing: 0.2,
  },
  viewAll: {
    backgroundColor: Colors.light.primary,
    paddingHorizontal: widthToDp(2.67),
    paddingVertical: heightToDp(0.4),
    borderRadius: 10,
  },
  viewAllText: {
    fontFamily: "Poppins",
    fontSize: widthToDp(2.93),
    fontWeight: "600",
    color: "#fff",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: heightToDp(1.6),
  },
  tile: {
    width: widthToDp(20),
    alignItems: "center",
  },
  imageWrap: {
    width: widthToDp(18.67),
    height: widthToDp(18.67),
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  label: {
    fontFamily: "Poppins",
    fontSize: widthToDp(2.93),
    color: "#323135",
    textAlign: "center",
    marginTop: heightToDp(0.6),
  },
});
