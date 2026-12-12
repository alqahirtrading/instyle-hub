import React from "react";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";
import { imagePath } from "../assets/images/imagepath";
import { Colors } from "../constants/Colors";
import { widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface StarRatingProps {
  rating: number;
  size?: number;
  maxRating?: number;
  onRatingChange?: (rating: number) => void;
  interactive?: boolean;
}

export default function StarRating({
  rating,
  size = 16,
  maxRating = 5,
  onRatingChange,
  interactive = false,
}: StarRatingProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleStarPress = (starValue: number) => {
    if (interactive && onRatingChange) {
      onRatingChange(starValue);
    }
  };

  const renderStar = (index: number) => {
    const starValue = index + 1;
    const isFilled = starValue <= rating;

    const starComponent = (
      <Image
        source={imagePath.starIcon}
        style={[
          { width: widthToDp(size / 4), height: widthToDp(size / 4) },
          !isFilled && { opacity: 0.3 },
        ]}
      />
    );

    if (interactive) {
      return (
        <TouchableOpacity
          key={index}
          onPress={() => handleStarPress(starValue)}
          style={styles.starTouchable}
        >
          {starComponent}
        </TouchableOpacity>
      );
    }

    return <View key={index}>{starComponent}</View>;
  };

  return (
    <View style={styles.container}>
      {Array.from({ length: maxRating }, (_, index) => renderStar(index))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  star: {
    borderRadius: 50,
  },
  starTouchable: {
    padding: 2,
  },
});
