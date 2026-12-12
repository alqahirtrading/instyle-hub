import { imagePath } from "@/assets/images/imagepath";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import supabase from "../constants/supabase";
import { useCategories } from "../hooks/useCategories";
import { useColorScheme } from "../hooks/useColorScheme";
import {
  addSearchQuery,
  removeSearchQuery,
  selectRecentSearches,
} from "../src/slices/searchHistorySlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import BackButton from "./ui/BackButton";

// Conditionally import voice module (not available in Expo Go)
let useVoice: any = null;
let VoiceMode: any = null;
try {
  const voiceModule = require("react-native-voicekit");
  useVoice = voiceModule.useVoice;
  VoiceMode = voiceModule.VoiceMode;
} catch (error) {
  // Voice module not available (e.g., in Expo Go)
  console.log("Voice module not available:", error);
}

interface SearchModalProps {
  visible: boolean;
  onClose: () => void;
  onSearch: (query: string) => void;
}

interface SearchSuggestion {
  id: string;
  name: string;
  categoryName: string | null;
}

export default function SearchModal({
  visible,
  onClose,
  onSearch,
}: SearchModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const { categories, loading } = useCategories();
  const dispatch = useAppDispatch();
  const userProfile = useAppSelector((state) => state.auth.userProfile);
  const isCustomer =
    userProfile?.user_type === "customer" || userProfile?.is_client === true;
  // Use a typed selector that passes the optional limit argument explicitly
  const recentSearches = useAppSelector((state) =>
    selectRecentSearches(state, 5),
  );

  // Speech recognition hook (only if module is available)
  const voiceHook = useVoice
    ? useVoice({
        locale: "en-US",
        mode: VoiceMode?.Continuous,
        enablePartialResults: true,
      })
    : null;

  const available = voiceHook?.available ?? false;
  const listening = voiceHook?.listening ?? false;
  const transcript = voiceHook?.transcript;
  const startListening = voiceHook?.startListening ?? (() => {});
  const stopListening = voiceHook?.stopListening ?? (() => {});

  const toggleListening = () => {
    if (!useVoice || !available) {
      Alert.alert(
        "Speech not available",
        "Speech recognition is not available. This feature requires a development build.",
      );
      return;
    }
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  };

  // Keep the input synced with the live transcript
  useEffect(() => {
    if (transcript !== undefined) {
      setSearchText(transcript);
    }
  }, [transcript]);

  // Stop listening when modal closes or component unmounts
  useEffect(() => {
    if (!visible && listening) {
      stopListening();
    }
  }, [visible, listening, stopListening]);

  useEffect(() => {
    return () => {
      if (listening) {
        stopListening();
      }
    };
  }, [listening, stopListening]);

  const handleSearch = (query: string) => {
    const trimmedQuery = query.trim();
    if (trimmedQuery) {
      // Add to search history
      dispatch(addSearchQuery(trimmedQuery));
      onSearch(trimmedQuery);
      onClose();
      // Navigate to SearchResults with the search query
      router.push({
        pathname: "/SearchResults",
        params: { searchQuery: trimmedQuery },
      });
    }
  };

  const handleCategoryPress = (categoryId: string, categoryName: string) => {
    // Add to search history
    dispatch(addSearchQuery(categoryName));
    // Fill the search bar with the category name
    setSearchText(categoryName);
    // Navigate to SearchResults with the category
    console.log("categoryIdcategoryId", categoryId);
    router.push({
      pathname: "/SearchResults",
      params: { categoryId: categoryId },
    });
    onClose();
  };

  const handleRecentSearchPress = (query: string) => {
    setSearchText(query);
    handleSearch(query);
  };

  const handleSuggestionPress = (suggestion: SearchSuggestion) => {
    setSearchText(suggestion.name);
    handleSearch(suggestion.name);
  };

  const handleRemoveRecentSearch = (searchId: string) => {
    dispatch(removeSearchQuery(searchId));
  };

  useEffect(() => {
    if (!visible) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const trimmedSearch = searchText.trim();
    if (trimmedSearch.length < 2) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    let cancelled = false;
    const timeoutId = setTimeout(async () => {
      try {
        setLoadingSuggestions(true);
        const safeTerm = trimmedSearch.replace(/[%_,.()]/g, " ").trim();
        const pattern = `%${safeTerm}%`;
        let directQuery = supabase
          .from("products")
          .select("id")
          .eq("status", "active")
          .or(
            `name.ilike.${pattern},sku.ilike.${pattern},brand.ilike.${pattern},description.ilike.${pattern}`,
          )
          .limit(30);
        if (isCustomer) {
          directQuery = directQuery.not("admin_price", "is", null);
        }

        const [directResult, fuzzyResult] = await Promise.all([
          directQuery,
          supabase.rpc("search_products_fuzzy", {
            p_search_term: trimmedSearch,
            p_limit: 30,
            p_is_customer: isCustomer,
          }),
        ]);

        if (directResult.error) {
          throw directResult.error;
        }

        const rankedIds = [
          ...new Set([
            ...(directResult.data || []).map((item: { id: string }) => item.id),
            ...((fuzzyResult.data || []) as { product_id?: string }[])
              .map((item) => item.product_id)
              .filter(Boolean),
          ]),
        ] as string[];

        if (!rankedIds.length) {
          if (!cancelled) setSuggestions([]);
          return;
        }

        const { data: products, error: productsError } = await supabase
          .from("products")
          .select("id, name, categories(name)")
          .in("id", rankedIds);

        if (productsError) {
          throw productsError;
        }

        const productMap = new Map(
          (products || []).map((item: any) => [
            item.id,
            {
              id: item.id,
              name: item.name,
              categoryName: Array.isArray(item.categories)
                ? item.categories[0]?.name ?? null
                : item.categories?.name ?? null,
            } as SearchSuggestion,
          ]),
        );

        const orderedSuggestions = rankedIds
          .map((id: string) => productMap.get(id))
          .filter(Boolean) as SearchSuggestion[];

        if (!cancelled) {
          setSuggestions(orderedSuggestions);
        }
      } catch (error) {
        console.error("Error fetching search suggestions:", error);
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingSuggestions(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [visible, searchText, isCustomer]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Header with Search Bar */}
        <View style={styles.header}>
          <BackButton onPress={onClose} />
          <View style={styles.searchContainer}>
            <View
              style={[styles.searchBar, { backgroundColor: colors.buttonText }]}
            >
              <View style={styles.searchContent}>
                <Image
                  source={imagePath.searchIcon}
                  style={styles.searchIcon}
                />
                <TextInput
                  style={[styles.searchInput, { color: colors.darkText }]}
                  placeholder="Find your favorite items"
                  placeholderTextColor={colors.placeholderText}
                  value={searchText}
                  onChangeText={setSearchText}
                  onSubmitEditing={() => handleSearch(searchText)}
                  autoFocus
                />
                <View style={styles.searchActions}>
                  <TouchableOpacity onPress={toggleListening}>
                    <Image
                      source={imagePath.micIcon}
                      style={[
                        styles.actionIcon,
                        listening ? { tintColor: colors.primary } : null,
                      ]}
                    />
                  </TouchableOpacity>
                  {/* <TouchableOpacity
                  onPress={() => console.log("Visual search pressed")}
                >
                  <Image
                    source={imagePath.searchVisualIcon}
                    style={styles.actionIcon}
                  />
                </TouchableOpacity> */}
                </View>
              </View>

              {listening && (
                <View
                  style={[
                    styles.listeningBanner,
                    { backgroundColor: colors.buttonText },
                  ]}
                >
                  <View style={styles.listeningLeft}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text
                      style={[styles.listeningText, { color: colors.darkText }]}
                    >
                      Listening...
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={stopListening}
                    style={[styles.stopButton, { borderColor: colors.primary }]}
                  >
                    <Text
                      style={[styles.stopButtonText, { color: colors.primary }]}
                    >
                      Stop
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {searchText.trim().length >= 2 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Suggestions
                </Text>
              </View>

              {loadingSuggestions ? (
                <View style={styles.loadingContainer}>
                  <Text
                    style={[styles.loadingText, { color: colors.secondaryText }]}
                  >
                    Finding matches...
                  </Text>
                </View>
              ) : suggestions.length > 0 ? (
                <View style={styles.recentSearchesContainer}>
                  {suggestions.map((suggestion) => (
                    <TouchableOpacity
                      key={suggestion.id}
                      style={[
                        styles.recentSearchItem,
                        { backgroundColor: colors.buttonText },
                      ]}
                      onPress={() => handleSuggestionPress(suggestion)}
                    >
                      <View style={styles.recentSearchContent}>
                        <Text
                          style={[
                            styles.recentSearchText,
                            { color: colors.darkText, fontWeight: "600" },
                          ]}
                          numberOfLines={1}
                        >
                          {suggestion.name}
                        </Text>
                      </View>
                      {suggestion.categoryName ? (
                        <Text
                          style={[
                            styles.suggestionMetaText,
                            { color: colors.secondaryText },
                          ]}
                          numberOfLines={1}
                        >
                          {suggestion.categoryName}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View style={styles.loadingContainer}>
                  <Text
                    style={[styles.loadingText, { color: colors.secondaryText }]}
                  >
                    No close matches yet
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Recent Searches Section */}
          {recentSearches.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                  Recent Searches
                </Text>
              </View>

              <View style={styles.recentSearchesContainer}>
                {recentSearches.map((search) => (
                  <TouchableOpacity
                    key={search.id}
                    style={[
                      styles.recentSearchItem,
                      { backgroundColor: colors.buttonText },
                    ]}
                    onPress={() => handleRecentSearchPress(search.query)}
                  >
                    <TouchableOpacity
                      style={styles.recentSearchContent}
                      onPress={() => handleRecentSearchPress(search.query)}
                    >
                      <Text
                        style={[
                          styles.recentSearchText,
                          { color: colors.darkText },
                        ]}
                        numberOfLines={1}
                      >
                        {search.query}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => handleRemoveRecentSearch(search.id)}
                    >
                      <Image
                        source={imagePath.cancelCircleIcon}
                        style={styles.removeIcon}
                      />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Categories Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
                Popular Searches
              </Text>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <Text
                  style={[styles.loadingText, { color: colors.secondaryText }]}
                >
                  Loading categories...
                </Text>
              </View>
            ) : categories.length > 0 ? (
              <View style={styles.categoriesGrid}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category.id}
                    style={[
                      styles.categoryItem,
                      { backgroundColor: colors.buttonText },
                    ]}
                    onPress={() =>
                      handleCategoryPress(category.id, category.name)
                    }
                  >
                    <Text
                      style={[styles.categoryText, { color: colors.darkText }]}
                    >
                      {category.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.loadingContainer}>
                <Text
                  style={[styles.loadingText, { color: colors.secondaryText }]}
                >
                  No categories available
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: heightToDp(5),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
    gap: widthToDp(2.67), // 10px
  },
  backButton: {
    width: widthToDp(11.73), // 44px
    height: widthToDp(11.73), // 44px
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  searchContainer: {
    flex: 1,
  },
  searchBar: {
    paddingHorizontal: widthToDp(4.27), // 16px
    paddingVertical: heightToDp(1.5), // 12px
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
  },
  searchIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  searchInput: {
    flex: 1,
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    // lineHeight: 17,
  },
  searchActions: {
    flexDirection: "row",
    gap: widthToDp(2.67), // 10px
  },
  actionIcon: {
    width: widthToDp(4.5), // 20px
    height: widthToDp(4.5), // 20px
    resizeMode: "contain",
  },
  listeningBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: widthToDp(5.33),
    marginTop: heightToDp(1),
    paddingHorizontal: widthToDp(4.27),
    paddingVertical: heightToDp(1.2),
    borderRadius: 8,
  },
  listeningLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(2.67),
  },
  listeningText: {
    fontFamily: "SF Pro Display",
    fontSize: widthToDp(3.73),
    fontWeight: "500",
  },
  stopButton: {
    paddingVertical: heightToDp(0.8),
    paddingHorizontal: widthToDp(3.2),
    borderRadius: 999,
    borderWidth: 1,
  },
  stopButtonText: {
    fontFamily: "SF Pro Display",
    fontWeight: "600",
    fontSize: widthToDp(3.2),
  },
  content: {
    flex: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
  },
  section: {
    marginBottom: heightToDp(4), // 32px
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(2), // 16px
  },
  sectionTitle: {
    fontFamily: "SF Pro Display",
    fontWeight: "700",
    fontSize: widthToDp(4.8), // 18px
    // lineHeight: 21.5,
    letterSpacing: 0.2, // 1.11%
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: "SF Pro Display",
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(1.07), // 4px
    paddingVertical: heightToDp(1.5), // 12px
  },
  categoryItem: {
    width: widthToDp(25.33), // 100px
    height: heightToDp(7.33), // 28px
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: heightToDp(1.5), // 12px
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryText: {
    fontFamily: "SF Pro Display",
    fontWeight: "500",
    fontSize: widthToDp(3.73), // 14px
    // lineHeight: 17,
    textAlign: "center",
  },
  recentSearchesContainer: {
    gap: heightToDp(1), // 8px
  },
  recentSearchItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4.27), // 16px
    paddingVertical: heightToDp(1.5), // 12px
    borderRadius: 8,
    // shadowColor: "#000",
    // shadowOffset: { width: 0, height: 2 },
    // shadowOpacity: 0.08,
    // shadowRadius: 4,
    // elevation: 2,
  },
  recentSearchContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: widthToDp(3.2), // 12px
  },
  recentSearchIcon: {
    width: widthToDp(5.33), // 20px
    height: widthToDp(5.33), // 20px
    opacity: 0.6,
  },
  recentSearchText: {
    flex: 1,
    fontFamily: "SF Pro Display",
    fontWeight: "400",
    fontSize: widthToDp(3.73), // 14px
    // lineHeight: 17,
  },
  removeButton: {
    padding: widthToDp(1.07), // 4px
    marginLeft: widthToDp(2.67), // 10px
  },
  removeIcon: {
    width: widthToDp(4.27), // 16px
    height: widthToDp(4.27), // 16px
    opacity: 0.6,
  },
  suggestionMetaText: {
    fontFamily: "SF Pro Display",
    fontWeight: "400",
    fontSize: widthToDp(3.2),
    marginLeft: widthToDp(2),
    maxWidth: widthToDp(26),
  },
});
