import { imagePath } from "@/assets/images/imagepath";
import { Image } from "expo-image";
import React from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

interface SearchBarSuggestion {
  id: string;
  label: string;
  meta?: string | null;
}

interface SearchBarProps {
  placeholder?: string;
  onSearch?: (text: string) => void;
  hideIcons?: boolean;
  value?: string;
  onChangeText?: (text: string) => void;
  onPress?: () => void;
  suggestions?: SearchBarSuggestion[];
  showSuggestions?: boolean;
  isLoadingSuggestions?: boolean;
  onSuggestionPress?: (suggestion: SearchBarSuggestion) => void;
  variant?: "default" | "home";
}

export default function SearchBar({
  placeholder = "Find your favorite items",
  onSearch,
  value,
  hideIcons,
  onChangeText,
  onPress,
  suggestions = [],
  showSuggestions = false,
  isLoadingSuggestions = false,
  onSuggestionPress,
  variant = "default",
}: SearchBarProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const isHome = variant === "home";

  const handleTextChange = (text: string) => {
    onChangeText?.(text);
    onSearch?.(text);
  };

  const renderSearchBar = () => {
    return (
      <View style={styles.searchContent}>
        <Image source={imagePath.searchIcon} style={styles.searchIcon} />

        <TextInput
          editable={!onPress}
          onPress={onPress}
          style={[styles.searchPlaceholder, { color: colors.placeholderText }]}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholderText}
          value={value}
          onChangeText={handleTextChange}
        />
        {value && value.length > 0 ? (
          <View style={{ flexDirection: "row", gap: widthToDp(2.67) }}>
            <TouchableOpacity onPress={() => onChangeText?.("")}>
              <Image
                source={imagePath.cancelCircleIcon}
                style={[
                  styles.micIcon,
                  {
                    width: widthToDp(4.5),
                    height: widthToDp(4.5),
                    resizeMode: "contain",
                  },
                ]}
              />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.container, isHome && styles.homeContainer]}>
      <View
        style={[
          styles.searchBar,
          isHome && styles.homeSearchBar,
          {
            backgroundColor: colors.buttonText,
            borderColor: isHome ? "rgba(0,0,0,0.13)" : colors.primary,
            borderWidth: isHome || (value && value.length > 0) ? 1 : 0,
          },
        ]}
      >
        {onPress ? (
          <TouchableOpacity onPress={onPress}>
            {renderSearchBar()}
          </TouchableOpacity>
        ) : (
          renderSearchBar()
        )}
      </View>

      {showSuggestions && !onPress && (
        <View
          style={[
            styles.suggestionsContainer,
            { backgroundColor: colors.buttonText, borderColor: colors.primary },
          ]}
        >
          {isLoadingSuggestions ? (
            <Text
              style={[styles.suggestionText, { color: colors.secondaryText }]}
              numberOfLines={1}
            >
              Finding matches...
            </Text>
          ) : suggestions.length > 0 ? (
            suggestions.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.id}
                style={styles.suggestionItem}
                onPress={() => onSuggestionPress?.(suggestion)}
              >
                <Text
                  style={[styles.suggestionText, { color: colors.darkText }]}
                  numberOfLines={1}
                >
                  {suggestion.label}
                </Text>
                {suggestion.meta ? (
                  <Text
                    style={[
                      styles.suggestionMetaText,
                      { color: colors.secondaryText },
                    ]}
                    numberOfLines={1}
                  >
                    {suggestion.meta}
                  </Text>
                ) : null}
              </TouchableOpacity>
            ))
          ) : (
            <Text
              style={[styles.suggestionText, { color: colors.secondaryText }]}
              numberOfLines={1}
            >
              No close matches yet
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: widthToDp(5.33),
    marginBottom: heightToDp(2),
    marginTop: heightToDp(2),
  },
  searchBar: {
    paddingHorizontal: widthToDp(4.27), // 16px
    // paddingVertical: heightToDp(1.5), // 12px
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
    paddingVertical: 10,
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
  suggestionsContainer: {
    marginTop: heightToDp(1),
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: heightToDp(0.8),
    paddingHorizontal: widthToDp(3.2),
  },
  suggestionItem: {
    paddingVertical: heightToDp(0.8),
  },
  suggestionText: {
    fontFamily: "SF Pro Display",
    fontSize: widthToDp(3.5),
    fontWeight: "500",
  },
  suggestionMetaText: {
    fontFamily: "SF Pro Display",
    fontSize: widthToDp(3.1),
    marginTop: heightToDp(0.2),
  },
  homeContainer: {
    marginHorizontal: widthToDp(6.93),
    marginTop: heightToDp(1.2),
    marginBottom: heightToDp(2),
  },
  homeSearchBar: {
    borderRadius: 18,
    paddingHorizontal: widthToDp(4.27),
  },
});
