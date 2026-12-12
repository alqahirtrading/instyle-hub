import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import {
  googlePlacesService,
  PlacePrediction,
  stripPlusCodePrefix,
} from "@/src/services/googlePlaces";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface LocationSearchProps {
  onLocationSelect: (
    placeId: string,
    address: string,
    lat: number,
    lng: number,
    pincode?: string
  ) => void;
  placeholder?: string;
  initialValue?: string;
}

export default function LocationSearch({
  onLocationSelect,
  placeholder = "Search for an address in UAE...",
  initialValue = "",
}: LocationSearchProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [searchText, setSearchText] = useState(initialValue);
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  /** Ignore programmatic text updates (after a pick) so the modal doesn't reopen. */
  const suppressSearchRef = useRef(false);
  const isModalVisibleRef = useRef(false);

  useEffect(() => {
    isModalVisibleRef.current = isModalVisible;
  }, [isModalVisible]);

  useEffect(() => {
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false;
      return;
    }

    // Only search while the picker is open — never reopen it from a filled value.
    if (!isModalVisibleRef.current) {
      return;
    }

    if (searchText.trim().length < 3) {
      setPredictions([]);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      performSearch();
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchText]);

  const closeModal = () => {
    Keyboard.dismiss();
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    setPredictions([]);
    setIsModalVisible(false);
  };

  const openModal = () => {
    setPredictions([]);
    setIsModalVisible(true);
  };

  const performSearch = async () => {
    if (!isModalVisibleRef.current) return;
    if (searchText.trim().length < 3) return;

    setIsLoading(true);
    try {
      const results = await googlePlacesService.searchPlaces(searchText);
      // Drop stale results if the user already closed/picked.
      if (!isModalVisibleRef.current) return;
      setPredictions(results);
    } catch (error) {
      console.error("Search error:", error);
      if (isModalVisibleRef.current) {
        Alert.alert("Error", "Failed to search for locations. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLocationSelect = async (prediction: PlacePrediction) => {
    try {
      setIsLoading(true);
      const placeDetails = await googlePlacesService.getPlaceDetails(
        prediction.place_id
      );

      const { lat, lng } = placeDetails.geometry.location;
      const address = stripPlusCodePrefix(placeDetails.formatted_address);

      let pincode: string | undefined;
      if (placeDetails.address_components) {
        const components = googlePlacesService.parseAddressComponents(
          placeDetails.address_components
        );
        pincode = components.postal_code;
      }

      // Close first so the filled address cannot re-trigger search + modal.
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      suppressSearchRef.current = true;
      setPredictions([]);
      setIsModalVisible(false);
      setSearchText(address);
      Keyboard.dismiss();

      onLocationSelect(prediction.place_id, address, lat, lng, pincode);
    } catch (error) {
      console.error("Error getting place details:", error);
      Alert.alert("Error", "Failed to get location details. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleModalSearchChange = (text: string) => {
    suppressSearchRef.current = false;
    setSearchText(text);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.searchContainer, { borderColor: colors.lightGray }]}>
        <TouchableOpacity
          onPress={openModal}
          activeOpacity={1}
          style={styles.searchFieldWrapper}
        >
          <TextInput
            style={[styles.searchInput, { color: colors.darkText }]}
            placeholder={placeholder}
            placeholderTextColor={colors.secondaryText}
            value={searchText}
            onChangeText={setSearchText}
            editable={false}
            pointerEvents="none"
          />
        </TouchableOpacity>
        {isLoading && (
          <ActivityIndicator
            size="small"
            color={colors.primary}
            style={styles.loadingIndicator}
          />
        )}
      </View>

      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={closeModal}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={closeModal}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
            style={styles.keyboardAvoidingView}
          >
            <View
              style={[
                styles.modalContent,
                { backgroundColor: colors.background },
              ]}
              onStartShouldSetResponder={() => true}
              onTouchEnd={(e) => e.stopPropagation()}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.darkText }]}>
                  Select Address
                </Text>
                <TouchableOpacity onPress={closeModal} style={styles.closeButton}>
                  <Text
                    style={[styles.closeButtonText, { color: colors.primary }]}
                  >
                    Close
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.modalSearchContainer,
                  { borderColor: colors.lightGray },
                ]}
              >
                <TextInput
                  style={[styles.modalSearchInput, { color: colors.darkText }]}
                  placeholder={placeholder}
                  placeholderTextColor={colors.secondaryText}
                  value={searchText}
                  onChangeText={handleModalSearchChange}
                  autoFocus={true}
                  returnKeyType="search"
                />
                {isLoading && (
                  <ActivityIndicator
                    size="small"
                    color={colors.primary}
                    style={styles.loadingIndicator}
                  />
                )}
              </View>

              {predictions.length > 0 ? (
                <ScrollView
                  style={styles.modalResultsList}
                  contentContainerStyle={styles.modalResultsListContent}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled={true}
                  keyboardDismissMode="on-drag"
                >
                  {predictions.map((item) => (
                    <TouchableOpacity
                      key={item.place_id}
                      style={[
                        styles.predictionItem,
                        { borderBottomColor: colors.dividerColor },
                      ]}
                      onPress={() => handleLocationSelect(item)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.predictionContent}>
                        <Text
                          style={[styles.mainText, { color: colors.darkText }]}
                        >
                          {item.structured_formatting.main_text}
                        </Text>
                        <Text
                          style={[
                            styles.secondaryText,
                            { color: colors.secondaryText },
                          ]}
                        >
                          {item.structured_formatting.secondary_text}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                !isLoading &&
                searchText.trim().length >= 3 && (
                  <View style={styles.modalNoResults}>
                    <Text
                      style={[
                        styles.noResultsText,
                        { color: colors.secondaryText },
                      ]}
                    >
                      No locations found
                    </Text>
                  </View>
                )
              )}

              {isLoading && predictions.length === 0 && (
                <View style={styles.modalLoading}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text
                    style={[
                      styles.loadingText,
                      { color: colors.secondaryText },
                    ]}
                  >
                    Searching...
                  </Text>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    zIndex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: widthToDp(2),
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(0.5),
    backgroundColor: "white",
  },
  searchFieldWrapper: {
    flex: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  loadingIndicator: {
    marginLeft: widthToDp(2),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: widthToDp(4),
    borderTopRightRadius: widthToDp(4),
    maxHeight: heightToDp(85),
    paddingBottom: heightToDp(4),
    minHeight: heightToDp(50),
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  modalTitle: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  closeButton: {
    paddingVertical: heightToDp(0.5),
    paddingHorizontal: widthToDp(3),
  },
  closeButtonText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  modalSearchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: widthToDp(2),
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
    marginHorizontal: widthToDp(5),
    marginTop: heightToDp(2),
    backgroundColor: "white",
  },
  modalSearchInput: {
    flex: 1,
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  modalResultsList: {
    flex: 1,
    marginTop: heightToDp(2),
  },
  modalResultsListContent: {
    paddingBottom: heightToDp(2),
  },
  modalNoResults: {
    paddingVertical: heightToDp(4),
    alignItems: "center",
    marginHorizontal: widthToDp(5),
  },
  modalLoading: {
    paddingVertical: heightToDp(4),
    alignItems: "center",
    marginHorizontal: widthToDp(5),
  },
  loadingText: {
    marginTop: heightToDp(1),
    fontSize: widthToDp(4),
    fontFamily: "Poppins",
  },
  predictionItem: {
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
  },
  predictionContent: {
    flex: 1,
  },
  mainText: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  secondaryText: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  noResultsText: {
    fontSize: widthToDp(4),
    fontWeight: "400",
    fontFamily: "Poppins",
  },
});
