import { imagePath } from "@/assets/images/imagepath";
import LocationSearch from "@/components/LocationSearch";
import { ThemedView } from "@/components/ThemedView";
import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import CustomPhoneInput from "@/components/ui/CustomPhoneInput";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import supabase from "@/constants/supabase";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useUserProfile } from "@/hooks/useUserProfile";
import { createUserAddress } from "@/src/actions/ordersActions";
import { UAE_CONFIG } from "@/src/constants/UAEConfig";
import {
  googlePlacesService,
  stripPlusCodePrefix,
} from "@/src/services/googlePlaces";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import BottomSheet, {
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import * as Location from "expo-location";
import { router } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Image,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

interface AddressForm {
  name: string;
  full_address: string;
  phone: string;
  pincode: string;
  delivery_instructions: string;
  is_default: boolean;
  latitude?: number;
  longitude?: number;
}

export default function AddNewAddressScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.orders);
  const { isAuthenticated, isGuest, user } = useUserProfile();

  const hasRealSession = Boolean(
    isAuthenticated && user?.id && user.id !== "guest" && !isGuest,
  );

  const redirectToLogin = useCallback(() => {
    Alert.alert(
      "Login required",
      "Please log in to save an address.",
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)");
            }
          },
        },
        {
          text: "Log in",
          onPress: () => router.replace("/onboarding/login"),
        },
      ],
      { cancelable: false },
    );
  }, []);

  // Gate the screen: guests / signed-out users must log in before adding addresses.
  useEffect(() => {
    let cancelled = false;

    const verifyAuth = async () => {
      if (isGuest || (user && user.id === "guest")) {
        if (!cancelled) redirectToLogin();
        return;
      }

      // Redux may still be loading; confirm with Supabase session.
      if (!hasRealSession) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!cancelled && !session?.user) {
          redirectToLogin();
        }
      }
    };

    verifyAuth();
    return () => {
      cancelled = true;
    };
  }, [hasRealSession, isGuest, user, redirectToLogin]);

  // Bottom sheet ref and snap points
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["25%", "50%", "90%"], []);

  // Keyboard state
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const [formData, setFormData] = useState<AddressForm>({
    name: "",
    full_address: "",
    phone: "",
    pincode: "",
    delivery_instructions: "",
    is_default: false,
  });

  const [errors, setErrors] = useState<Partial<AddressForm>>({});
  const [selectedCoordinate, setSelectedCoordinate] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [isLoadingAddress, setIsLoadingAddress] = useState(false);

  // Default coordinates for UAE
  const defaultCoordinates = UAE_CONFIG.DEFAULT_MAP_REGION;

  // Use selected coordinates or default to UAE
  const mapCoordinates =
    formData.latitude && formData.longitude
      ? {
          latitude: formData.latitude,
          longitude: formData.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }
      : defaultCoordinates;

  // Keyboard event listeners with improved handling
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      "keyboardDidShow",
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setIsKeyboardVisible(true);
        // Expand bottom sheet when keyboard appears with a slight delay
        setTimeout(() => {
          bottomSheetRef.current?.snapToIndex(2);
        }, 100);
      }
    );

    const keyboardDidHideListener = Keyboard.addListener(
      "keyboardDidHide",
      () => {
        setKeyboardHeight(0);
        setIsKeyboardVisible(false);
        // Return to normal snap point when keyboard hides
        setTimeout(() => {
          bottomSheetRef.current?.snapToIndex(1);
        }, 100);
      }
    );

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  const handleBackPress = () => {
    router.back();
  };

  const handleNotificationPress = () => {
    console.log("Notification pressed");
    router.push("/notifications");
  };

  const handleCancelPress = () => {
    router.back();
  };

  // Bottom sheet handlers
  const handleSheetChanges = useCallback((index: number) => {
    console.log("handleSheetChanges", index);
  }, []);

  const handlePresentModalPress = useCallback(() => {
    bottomSheetRef.current?.expand();
  }, []);

  const handleClosePress = useCallback(() => {
    bottomSheetRef.current?.close();
  }, []);

  const validateForm = (): boolean => {
    const newErrors: Partial<AddressForm> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Complete address with landmark is required";
    }

    if (!formData.full_address.trim()) {
      newErrors.full_address = "Address is required";
    }

    if (!formData.pincode.trim()) {
      newErrors.pincode = "Pincode is required";
    }

    // Validate phone number if provided
    if (formData.phone.trim()) {
      // Check if phone has country code (starts with +)
      if (!formData.phone.startsWith("+")) {
        newErrors.phone = "Phone number must include country code (e.g., +971)";
      } else {
        // Validate phone number format - check if it's a valid phone number with country code
        const phoneRegex = /^\+[1-9]\d{1,14}$/;
        if (!phoneRegex.test(formData.phone)) {
          newErrors.phone =
            "Please enter a valid phone number with country code";
        } else {
          // Validate minimum 6 digits (excluding country code)
          const digitsOnly = formData.phone.replace(/^\+\d{1,3}/, ""); // Remove country code
          if (digitsOnly.length < 6) {
            newErrors.phone = "Phone number must have at least 6 digits";
          }
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLocationSelect = (
    placeId: string,
    address: string,
    lat: number,
    lng: number,
    pincode?: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      full_address: address,
      latitude: lat,
      longitude: lng,
      pincode: pincode || "", // Prefill if available, otherwise clear for manual entry
    }));
    setSelectedCoordinate({ latitude: lat, longitude: lng });
  };

  const mapAddressFromGeocode = (
    address: Location.LocationGeocodedAddress
  ) => {
    const formatted = address.formattedAddress?.trim();
    if (formatted) return stripPlusCodePrefix(formatted);

    const street = [address.streetNumber, address.street]
      .filter(Boolean)
      .join(" ")
      .trim();
    const parts = [
      address.name,
      street,
      address.district,
      address.subregion,
      address.city,
      address.region,
      address.country,
    ];
    const unique: string[] = [];
    parts.forEach((part) => {
      const text = part?.trim();
      if (!text) return;
      if (unique.some((item) => item.toLowerCase() === text.toLowerCase())) {
        return;
      }
      unique.push(text);
    });
    return unique.join(", ");
  };

  const handleMapPress = async (event: any) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;

    setSelectedCoordinate({ latitude, longitude });
    setIsLoadingAddress(true);

    try {
      // First, try to get location permission
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        console.log("Location permission denied, using coordinates fallback");
        setFormData((prev) => ({
          ...prev,
          latitude,
          longitude,
          full_address: `Selected Location (${latitude.toFixed(
            6
          )}, ${longitude.toFixed(6)})`,
          pincode: "", // Clear pincode for manual entry
        }));
        return;
      }

      // Try reverse geocoding first
      try {
        const result = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });

        if (result.length > 0) {
          const address = result[0];
          const fullAddress = mapAddressFromGeocode(address);
          const hasPlaceDetail = Boolean(
            address.formattedAddress ||
              address.street ||
              address.streetNumber ||
              address.name ||
              address.district
          );

          if (fullAddress && hasPlaceDetail) {
            setFormData((prev) => ({
              ...prev,
              latitude,
              longitude,
              full_address: fullAddress,
              pincode: address.postalCode || "",
            }));
            return;
          }
        }
      } catch (reverseGeocodeError) {
        console.log(
          "Reverse geocoding failed, trying Google Places API:",
          reverseGeocodeError
        );
      }

      // Fallback: Use Google Places API to find nearby places
      try {
        const nearbyPlaces = await findNearbyPlaces(latitude, longitude);

        if (nearbyPlaces.length > 0) {
          const closestPlace = nearbyPlaces[0];
          setFormData((prev) => ({
            ...prev,
            latitude,
            longitude,
            full_address:
              stripPlusCodePrefix(closestPlace.formatted_address || "") ||
              closestPlace.name ||
              `Selected Location (${latitude.toFixed(6)}, ${longitude.toFixed(
                6
              )})`,
            pincode: closestPlace.postal_code || "", // Prefill if available, otherwise clear for manual entry
          }));
        } else {
          // Final fallback to coordinates
          setFormData((prev) => ({
            ...prev,
            latitude,
            longitude,
            full_address: `Selected Location (${latitude.toFixed(
              6
            )}, ${longitude.toFixed(6)})`,
            pincode: "", // Clear pincode for manual entry
          }));
        }
      } catch (placesError) {
        console.log("Google Places API failed:", placesError);
        // Final fallback to coordinates
        setFormData((prev) => ({
          ...prev,
          latitude,
          longitude,
          full_address: `Selected Location (${latitude.toFixed(
            6
          )}, ${longitude.toFixed(6)})`,
          pincode: "", // Clear pincode for manual entry
        }));
      }
    } catch (error) {
      console.error("Error getting address:", error);
      // Final fallback to coordinates
      setFormData((prev) => ({
        ...prev,
        latitude,
        longitude,
        full_address: `Selected Location (${latitude.toFixed(
          6
        )}, ${longitude.toFixed(6)})`,
        pincode: "", // Clear pincode for manual entry
      }));
    } finally {
      setIsLoadingAddress(false);
    }
  };

  // Helper function to find nearby places using Google Places API
  const findNearbyPlaces = async (latitude: number, longitude: number) => {
    try {
      console.log("Searching for nearby places at:", latitude, longitude);

      // Try to use Google Places API for reverse geocoding
      try {
        // Create a search query using coordinates
        const searchQuery = `${latitude},${longitude}`;
        const predictions = await googlePlacesService.searchPlaces(searchQuery);

        if (predictions.length > 0) {
          // Get the first prediction and its details
          const firstPrediction = predictions[0];
          const placeDetails = await googlePlacesService.getPlaceDetails(
            firstPrediction.place_id
          );

          // Extract postal code from address components
          let postalCode = "";
          if (placeDetails.address_components) {
            const components = googlePlacesService.parseAddressComponents(
              placeDetails.address_components
            );
            postalCode = components.postal_code || "";
          }

          return [
            {
              name:
                placeDetails.name ||
                firstPrediction.structured_formatting.main_text,
              vicinity: firstPrediction.structured_formatting.secondary_text,
              formatted_address: stripPlusCodePrefix(
                placeDetails.formatted_address
              ),
              postal_code: postalCode,
            },
          ];
        }
      } catch (placesError) {
        console.log("Google Places API failed, using fallback:", placesError);
      }

      // Fallback: Use a more descriptive fallback based on coordinates
      const latStr = latitude.toFixed(4);
      const lngStr = longitude.toFixed(4);

      // Create a more user-friendly location name
      let locationName = `Selected Location`;

      // Add some context based on coordinates (this is a simple heuristic)
      if (latitude > 0) {
        locationName += ` (Northern Hemisphere)`;
      } else {
        locationName += ` (Southern Hemisphere)`;
      }

      if (longitude > 0) {
        locationName += ` (Eastern Hemisphere)`;
      } else {
        locationName += ` (Western Hemisphere)`;
      }

      return [
        {
          name: locationName,
          vicinity: `Coordinates: ${latStr}, ${lngStr}`,
          formatted_address: `${locationName} - ${latStr}, ${lngStr}`,
          postal_code: "",
        },
      ];
    } catch (error) {
      console.error("Error finding nearby places:", error);
      return [];
    }
  };

  const handleAddAddress = async () => {
    if (!validateForm()) {
      Alert.alert("Validation Error", "Please fill in all required fields");
      return;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (
        !session?.user ||
        isGuest ||
        !hasRealSession ||
        user?.id === "guest"
      ) {
        redirectToLogin();
        return;
      }

      const addressData = {
        name: formData.name.trim(),
        full_address: formData.full_address.trim(),
        phone: formData.phone.trim() || undefined,
        pincode: formData.pincode.trim(),
        delivery_instructions:
          formData.delivery_instructions.trim() || undefined,
        is_default: formData.is_default,
        latitude: formData.latitude,
        longitude: formData.longitude,
      };

      await dispatch(createUserAddress(addressData)).unwrap();

      Alert.alert("Success", "Address added successfully!", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error: any) {
      console.error("Error adding address:", error);
      const message =
        typeof error === "string"
          ? error
          : error?.message || "Failed to add address. Please try again.";

      if (
        message.toLowerCase().includes("not authenticated") ||
        message.toLowerCase().includes("jwt")
      ) {
        redirectToLogin();
        return;
      }

      Alert.alert("Error", message);
    }
  };

  const handleToggleDefault = () => {
    setFormData((prev) => ({
      ...prev,
      is_default: !prev.is_default,
    }));
  };

  const updateFormData = (
    field: keyof AddressForm,
    value: string | boolean
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton />

          <Text style={[styles.headerTitle, { color: colors.darkText }]}>
            New Address
          </Text>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={handleNotificationPress}
          >
            <Image
              source={imagePath.notificationIcon}
              style={styles.notificationIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Map Section */}
        <View style={styles.mapContainer}>
          <MapView
            provider={
              Platform.OS === "ios" ? PROVIDER_DEFAULT : PROVIDER_GOOGLE
            }
            style={styles.map}
            initialRegion={mapCoordinates}
            region={mapCoordinates}
            showsUserLocation={true}
            showsMyLocationButton={true}
            onPress={handleMapPress}
          >
            {/* Center marker for selected location */}
            <Marker
              coordinate={{
                latitude:
                  selectedCoordinate?.latitude || mapCoordinates.latitude,
                longitude:
                  selectedCoordinate?.longitude || mapCoordinates.longitude,
              }}
              title={formData.full_address || "Selected Location"}
              description="Tap on the map to select a location"
            />
          </MapView>
        </View>

        {/* Bottom Sheet with improved keyboard handling */}
        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          onChange={handleSheetChanges}
          enablePanDownToClose={false}
          backgroundStyle={{ backgroundColor: colors.background }}
          keyboardBehavior="extend"
          keyboardBlurBehavior="restore"
          android_keyboardInputMode="adjustResize"
          enableContentPanningGesture={false}
          enableHandlePanningGesture={true}
        >
          <BottomSheetScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={true}
            overScrollMode="auto"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets={true}
            automaticallyAdjustContentInsets={true}
          >
            {/* Address Section Header */}
            <View style={styles.addressSection}>
              <View style={styles.addressHeader}>
                <Text style={[styles.addressTitle, { color: colors.darkText }]}>
                  Address Details
                </Text>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={handleCancelPress}
                >
                  <Image
                    source={imagePath.cancelCircleIcon}
                    style={styles.cancelIcon}
                  />
                </TouchableOpacity>
              </View>
              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.dividerColor },
                ]}
              />
            </View>

            {/* Form Content */}
            <View style={styles.formContainer}>
              {/* Address Name Field */}
              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, { color: colors.darkText }]}>
                  Complete address with landmark *
                </Text>
                <View
                  style={[
                    styles.inputField,
                    {
                      borderColor: errors.name
                        ? colors.danger
                        : colors.lightGray,
                    },
                  ]}
                >
                  <BottomSheetTextInput
                    style={[styles.textInput, { color: colors.darkText }]}
                    placeholder=""
                    placeholderTextColor={colors.secondaryText}
                    value={formData.name}
                    onChangeText={(text) => updateFormData("name", text)}
                  />
                </View>
                {errors.name && (
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {errors.name}
                  </Text>
                )}
              </View>

              {/* Location Search Field */}
              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, { color: colors.darkText }]}>
                  Address *
                </Text>
                {isLoadingAddress ? (
                  <View
                    style={[
                      styles.inputField,
                      { borderColor: colors.lightGray },
                    ]}
                  >
                    <Text
                      style={[
                        styles.textInput,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Finding location details...
                    </Text>
                  </View>
                ) : (
                  <LocationSearch
                    onLocationSelect={handleLocationSelect}
                    placeholder="Search for an address worldwide..."
                    initialValue={formData.full_address}
                  />
                )}
                {errors.full_address && (
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {errors.full_address}
                  </Text>
                )}
              </View>

              {/* Phone Field */}
              <View style={styles.inputContainer}>
                <CustomPhoneInput
                  label="Phone Number"
                  value={formData.phone}
                  onChangePhoneNumber={(formattedPhone) => {
                    // This will be called with the full phone number including country code (e.g., "+971501234567")
                    updateFormData("phone", formattedPhone);
                  }}
                  placeholder="Enter your phone number (optional)"
                  error={errors.phone}
                />
              </View>

              {/* Pincode Field */}
              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, { color: colors.darkText }]}>
                  Pincode *
                </Text>
                <View
                  style={[
                    styles.inputField,
                    {
                      borderColor: errors.pincode
                        ? colors.danger
                        : colors.lightGray,
                    },
                  ]}
                >
                  <BottomSheetTextInput
                    style={[styles.textInput, { color: colors.darkText }]}
                    placeholder="Enter pincode"
                    placeholderTextColor={colors.secondaryText}
                    value={formData.pincode}
                    onChangeText={(text) => updateFormData("pincode", text)}
                    keyboardType="numeric"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                {errors.pincode && (
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {errors.pincode}
                  </Text>
                )}
              </View>

              {/* Delivery Instructions Field */}
              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, { color: colors.darkText }]}>
                  Delivery Instructions
                </Text>
                <View
                  style={[
                    styles.inputField,
                    styles.multilineInputField,
                    {
                      borderColor: colors.lightGray,
                    },
                  ]}
                >
                  <BottomSheetTextInput
                    style={[
                      styles.textInput,
                      styles.multilineTextInput,
                      { color: colors.darkText },
                    ]}
                    placeholder="e.g., Leave at front door, Ring doorbell, Call before delivery"
                    placeholderTextColor={colors.secondaryText}
                    value={formData.delivery_instructions}
                    onChangeText={(text) =>
                      updateFormData("delivery_instructions", text)
                    }
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                </View>
              </View>

              {/* Default Address Checkbox */}
              <View style={styles.checkboxContainer}>
                <TouchableOpacity
                  style={[
                    styles.checkbox,
                    {
                      borderColor: formData.is_default
                        ? colors.primary
                        : colors.lightGray,
                      backgroundColor: formData.is_default
                        ? colors.primary
                        : "transparent",
                    },
                  ]}
                  onPress={handleToggleDefault}
                >
                  {formData.is_default && <View style={styles.checkboxInner} />}
                </TouchableOpacity>
                <Text
                  style={[
                    styles.checkboxLabel,
                    { color: colors.secondaryText },
                  ]}
                >
                  Make this as a default address
                </Text>
              </View>

              {/* Add Button */}
              <View style={styles.buttonContainer}>
                <CustomButton
                  title={loading ? "Adding..." : "Add Address"}
                  variant="primary"
                  size="small"
                  onPress={handleAddAddress}
                  disabled={loading}
                />
              </View>
            </View>
          </BottomSheetScrollView>
        </BottomSheet>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    marginTop: heightToDp(2),
  },
  backButton: {
    width: widthToDp(11),
    height: widthToDp(11),
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
  },
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  notificationButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  notificationIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
  },
  mapContainer: {
    height: heightToDp(60),
    marginTop: heightToDp(2),
    position: "relative",
  },
  map: {
    flex: 1,
  },
  locationIconContainer: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -widthToDp(8) }, { translateY: -widthToDp(8) }],
  },
  locationIcon: {
    width: widthToDp(16),
    height: widthToDp(16),
    tintColor: "#115740",
  },
  drawerHandle: {
    width: widthToDp(10),
    height: heightToDp(0.5),
    backgroundColor: "#E0E0E5",
    borderRadius: widthToDp(0.5),
    alignSelf: "center",
    marginTop: heightToDp(2),
  },
  // New scroll container styles with improved keyboard handling
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: heightToDp(15), // Extra padding at bottom for better scrolling with keyboard
    minHeight: heightToDp(100), // Ensure minimum height for proper scrolling
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
  },
  formScroll: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: heightToDp(2),
  },
  inputLabel: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  inputField: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: widthToDp(2),
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(0.5),
  },
  textInput: {
    flex: 1,
    fontSize: widthToDp(4),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  multilineInputField: {
    minHeight: heightToDp(8),
    paddingVertical: heightToDp(1),
  },
  multilineTextInput: {
    minHeight: heightToDp(6),
    textAlignVertical: "top",
  },
  errorText: {
    fontSize: widthToDp(3.5),
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
  },
  chevronIcon: {
    width: widthToDp(6),
    height: widthToDp(6),
    tintColor: "#323135",
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: heightToDp(2),
  },
  checkbox: {
    width: widthToDp(5),
    height: widthToDp(5),
    borderRadius: widthToDp(1.5),
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginRight: widthToDp(2),
  },
  checkboxInner: {
    width: widthToDp(3),
    height: widthToDp(3),
    borderRadius: widthToDp(1.5),
    backgroundColor: Colors.light.buttonText,
  },
  checkboxLabel: {
    fontSize: widthToDp(4),
    fontWeight: "400",
    fontFamily: "General Sans",
  },
  addressSection: {
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
  },
  addressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: heightToDp(2),
  },
  addressTitle: {
    fontSize: widthToDp(5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  cancelButton: {
    width: widthToDp(6),
    height: widthToDp(6),
    justifyContent: "center",
    alignItems: "center",
  },
  cancelIcon: {
    width: widthToDp(4),
    height: widthToDp(4),
    tintColor: "#323135",
  },
  divider: {
    height: 1,
    marginBottom: heightToDp(2),
  },
  addButton: {
    marginTop: heightToDp(2),
  },
  bottomSheetContent: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(2),
    paddingBottom: heightToDp(5),
  },
  buttonContainer: {
    marginTop: heightToDp(4),
    paddingHorizontal: widthToDp(2),
    marginBottom: heightToDp(38), // Increased bottom margin for better keyboard spacing
  },
});
