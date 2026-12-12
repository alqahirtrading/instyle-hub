import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface CategoryCardProps {
  category: {
    id: string;
    name: string;
  };
  isSelected?: boolean;
  onPress?: () => void;
}

const CategoryCard = React.memo(function CategoryCard({
  category,
  isSelected = false,
  onPress,
}: CategoryCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: isSelected
              ? colors.primary
              : colors.primary + "20",
            borderColor: isSelected ? colors.primary : colors.primary + "40",
            borderWidth: 1,
          },
        ]}
      >
        <Text
          style={[
            styles.categoryText,
            {
              color: isSelected ? colors.buttonText : colors.primary,
              fontWeight: isSelected ? "600" : "500",
            },
          ]}
        >
          {category.name}
        </Text>
      </View>

      {/* <Text
        style={[
          styles.categoryName,
          {
            color: isSelected ? colors.primary : colors.mediumGray,
            fontWeight: isSelected ? "600" : "400",
          },
        ]}
      >
        {category.name}
      </Text> */}
    </TouchableOpacity>
  );
});

export default CategoryCard;

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: widthToDp(1.07), // 4px
    minWidth: widthToDp(16), // 60px for better touch target
  },
  iconContainer: {
    paddingHorizontal: widthToDp(4), // 15px
    paddingVertical: heightToDp(1), // 8px
    borderRadius: 1000,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    minWidth: widthToDp(16), // 60px
  },
  categoryText: {
    fontSize: widthToDp(3.47), // 13px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 19,
    textAlign: "center",
  },
  categoryName: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 17,
    textAlign: "center",
  },
});
