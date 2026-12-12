import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { Subcategory } from "../../src/types/categories";
import RemoteImage from "../RemoteImage";

type SubcategoryRailCardProps = {
  item: Subcategory;
  onPress: (subcategory: Subcategory) => void;
};

/** Portrait card matching design reference (~4:5). */
const CARD_WIDTH = widthToDp(28);
const CARD_HEIGHT = widthToDp(34);

export default function SubcategoryRailCard({
  item,
  onPress,
}: SubcategoryRailCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const remoteUri = item.image?.trim() || null;
  const showImage = Boolean(remoteUri);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(item)}
      activeOpacity={0.55}
      delayPressIn={0}
    >
      <View pointerEvents="none" style={styles.imageFrame}>
        {showImage ? (
          <RemoteImage
            uri={remoteUri}
            style={styles.image}
            contentFit="cover"
            transition={0}
            recyclingKey={item.id}
            thumb={{ width: 400, quality: 70 }}
            pointerEvents="none"
          />
        ) : (
          <View
            style={[styles.image, { backgroundColor: colors.primary + "33" }]}
          />
        )}
      </View>
      <Text style={[styles.label, { color: colors.darkText }]} numberOfLines={2}>
        {item.name}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    alignItems: "center",
  },
  imageFrame: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: widthToDp(5.5),
    overflow: "hidden",
    backgroundColor: "#E8ECE9",
  },
  image: {
    ...StyleSheet.absoluteFillObject,
  },
  label: {
    marginTop: heightToDp(1),
    minHeight: widthToDp(8.4),
    fontSize: widthToDp(3.2),
    fontWeight: "700",
    fontFamily: "Poppins",
    textAlign: "center",
    lineHeight: widthToDp(4.2),
    paddingHorizontal: widthToDp(0.5),
  },
});
