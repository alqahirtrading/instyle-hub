import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import RemoteImage from "./RemoteImage";

interface CategoryCardWithImageProps {
  item: {
    id: string;
    name: string;
    image?: string;
  };
  onPress: (categoryId: string, categoryName: string) => void;
}

export default function CategoryCardWithImage({
  item,
  onPress,
}: CategoryCardWithImageProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const imageUrl = item.image?.trim() || null;

  return (
    <TouchableOpacity
      style={styles.categoryCard}
      onPress={() => onPress(item.id, item.name)}
      activeOpacity={0.85}
    >
      {imageUrl ? (
        <RemoteImage
          uri={imageUrl}
          style={styles.categoryImage}
          contentFit="cover"
          transition={200}
          recyclingKey={item.id}
          thumb={{ width: 400, quality: 70 }}
        />
      ) : (
        <View
          style={[styles.categoryImage, { backgroundColor: colors.primary }]}
        />
      )}
      <View style={styles.categoryOverlay}>
        <Text style={styles.categoryName}>{item.name}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  categoryCard: {
    width: widthToDp(42),
    height: heightToDp(15),
    borderRadius: 12,
    marginBottom: heightToDp(2),
    overflow: "hidden",
    backgroundColor: "#D1D5DB",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  categoryImage: {
    ...StyleSheet.absoluteFillObject,
  },
  categoryOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  categoryName: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: widthToDp(2),
    color: "#FFFFFF",
  },
});
