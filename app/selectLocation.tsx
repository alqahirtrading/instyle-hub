import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { UAE_CONFIG } from "@/src/constants/UAEConfig";
import { ensureCurrentUserLocation } from "@/src/services/deviceLocation";
import {
  googlePlacesService,
  PlacePrediction,
  extractPincodeFromText,
  stripPlusCodePrefix,
} from "@/src/services/googlePlaces";
import { setUserLocation } from "@/src/slices/userLocationSlice";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
  Region,
} from "react-native-maps";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const DEFAULT_DELTA = 0.02;

export default function SelectLocationScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const savedLocation = useAppSelector((state) => state.userLocation);
  const mapRef = useRef<MapView>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const searchRequestId = useRef(0);
  const skipSearchForText = useRef<string | null>(null);

  const [coordinate, setCoordinate] = useState({
    latitude: savedLocation.latitude || UAE_CONFIG.CENTER.latitude,
    longitude: savedLocation.longitude || UAE_CONFIG.CENTER.longitude,
  });
  const [address, setAddress] = useState(savedLocation.address);
  const [label, setLabel] = useState(savedLocation.label);
  const [pincode, setPincode] = useState<string | null>(
    savedLocation.pincode || null
  );
  const [searchText, setSearchText] = useState("");
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);

  const region: Region = {
    latitude: coordinate.latitude,
    longitude: coordinate.longitude,
    latitudeDelta: DEFAULT_DELTA,
    longitudeDelta: DEFAULT_DELTA,
  };

  useEffect(() => {
    if (skipSearchForText.current === searchText) {
      skipSearchForText.current = null;
      setPredictions([]);
      return;
    }

    if (searchText.trim().length < 3) {
      setPredictions([]);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const requestId = ++searchRequestId.current;
    searchTimeoutRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await googlePlacesService.searchPlaces(searchText);
        if (searchRequestId.current !== requestId) return;
        setPredictions(results || []);
      } catch (error) {
        console.warn("Places search failed:", error);
        if (searchRequestId.current !== requestId) return;
        setPredictions([]);
      } finally {
        if (searchRequestId.current === requestId) {
          setSearching(false);
        }
      }
    }, 400);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchText]);

  const animateTo = (latitude: number, longitude: number) => {
    mapRef.current?.animateToRegion(
      {
        latitude,
        longitude,
        latitudeDelta: DEFAULT_DELTA,
        longitudeDelta: DEFAULT_DELTA,
      },
      400
    );
  };

  const applyCoordinate = async (
    latitude: number,
    longitude: number,
    knownAddress?: string,
    knownLabel?: string,
    knownPincode?: string | null
  ) => {
    setCoordinate({ latitude, longitude });
    animateTo(latitude, longitude);

    const fromText =
      knownPincode?.trim() ||
      extractPincodeFromText(knownAddress) ||
      extractPincodeFromText(knownLabel);

    if (knownAddress && fromText) {
      setAddress(knownAddress);
      setLabel(knownLabel || knownAddress);
      setPincode(fromText);
      return;
    }

    if (knownAddress) {
      setAddress(knownAddress);
      setLabel(knownLabel || knownAddress);
    }

    setResolving(true);
    try {
      const result = await googlePlacesService.reverseGeocode(
        latitude,
        longitude
      );
      if (result) {
        if (!knownAddress) {
          setAddress(result.address);
          setLabel(result.label);
        }
        setPincode(
          result.pincode?.trim() ||
            extractPincodeFromText(result.address) ||
            null
        );
      } else if (!knownAddress) {
        const fallback = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        setAddress(fallback);
        setLabel(fallback);
        setPincode(null);
      } else {
        setPincode(null);
      }
    } catch (error) {
      console.warn("Reverse geocode failed:", error);
      if (!knownAddress) {
        // keep existing address if any
      } else {
        setPincode(null);
      }
    } finally {
      setResolving(false);
    }
  };

  const handleSelectPrediction = async (prediction: PlacePrediction) => {
    Keyboard.dismiss();
    searchRequestId.current += 1;
    setPredictions([]);
    setSearching(true);
    try {
      const details = await googlePlacesService.getPlaceDetails(
        prediction.place_id
      );
      const { lat, lng } = details.geometry.location;
      const formatted = stripPlusCodePrefix(details.formatted_address);
      const components = googlePlacesService.parseAddressComponents(
        details.address_components || []
      );
      const city =
        components.locality ||
        components.sublocality ||
        components.administrative_area_level_1;
      const country =
        components.country === "United Arab Emirates"
          ? "U.A.E."
          : components.country;
      const nextLabel = [city, country].filter(Boolean).join(", ") || formatted;

      skipSearchForText.current = formatted;
      setSearchText(formatted);
      setPredictions([]);
      await applyCoordinate(
        lat,
        lng,
        formatted,
        nextLabel,
        components.postal_code || null
      );
    } catch (error) {
      console.warn("Place details failed:", error);
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    if (locating || resolving) return;

    setLocating(true);
    Keyboard.dismiss();
    searchRequestId.current += 1;
    skipSearchForText.current = "";
    setSearchText("");
    setPredictions([]);

    try {
      const { location: current } = await ensureCurrentUserLocation({
        prompt: true,
      });
      if (!current) {
        return;
      }

      setSearchText("");
      await applyCoordinate(
        current.latitude,
        current.longitude,
        current.address,
        current.label || current.address,
        current.pincode,
      );
    } catch (error) {
      console.warn("Current location failed:", error);
      Alert.alert(
        "Location unavailable",
        "Could not get your current location. Please try again.",
      );
    } finally {
      setLocating(false);
    }
  };

  const handleConfirm = () => {
    dispatch(
      setUserLocation({
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        address,
        label: address,
        pincode: pincode?.trim() || null,
      })
    );
    // Return to the previous screen (e.g. Same Day). Only fall back to home
    // when there is nothing to pop (opened as root).
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, { color: colors.darkText }]}>
          Select location
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          provider={Platform.OS === "ios" ? PROVIDER_DEFAULT : PROVIDER_GOOGLE}
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          showsUserLocation
          showsMyLocationButton={false}
          onPress={(event) => {
            const next = event.nativeEvent.coordinate;
            applyCoordinate(next.latitude, next.longitude);
          }}
        >
          <Marker
            coordinate={coordinate}
            draggable
            onDragEnd={(event) => {
              const next = event.nativeEvent.coordinate;
              applyCoordinate(next.latitude, next.longitude);
            }}
            title={label}
            description="Drag to update location"
          />
        </MapView>

        <View style={styles.searchOverlay}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.background,
                borderColor: colors.lightGray,
              },
            ]}
          >
            <TextInput
              style={[styles.searchInput, { color: colors.darkText }]}
              placeholder="Search for an address"
              placeholderTextColor={colors.placeholderText}
              value={searchText}
              onChangeText={setSearchText}
              autoCorrect={false}
              returnKeyType="search"
            />
            {searching ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : null}
          </View>
          {predictions.length > 0 ? (
            <ScrollView
              style={[
                styles.predictions,
                { backgroundColor: colors.background },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {predictions.map((item) => (
                <TouchableOpacity
                  key={item.place_id}
                  style={[
                    styles.predictionRow,
                    { borderBottomColor: colors.dividerColor },
                  ]}
                  onPress={() => handleSelectPrediction(item)}
                >
                  <Text
                    style={[styles.predictionMain, { color: colors.darkText }]}
                    numberOfLines={1}
                  >
                    {item.structured_formatting?.main_text || item.description}
                  </Text>
                  <Text
                    style={[
                      styles.predictionSecondary,
                      { color: colors.secondaryText },
                    ]}
                    numberOfLines={1}
                  >
                    {item.structured_formatting?.secondary_text || ""}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
        </View>

        <TouchableOpacity
          style={[
            styles.currentLocationButton,
            {
              backgroundColor: colors.background,
              opacity: locating ? 0.7 : 1,
            },
          ]}
          onPress={handleUseCurrentLocation}
          disabled={locating || resolving}
          activeOpacity={0.85}
          accessibilityLabel="Use current location"
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="locate" size={18} color={colors.primary} />
          )}
          <Text style={[styles.currentLocationText, { color: colors.primary }]}>
            {locating ? "Getting location..." : "Use current location"}
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            paddingBottom: Math.max(insets.bottom, 12) + heightToDp(1.5),
          },
        ]}
      >
        <Text style={[styles.footerLabel, { color: colors.secondaryText }]}>
          Selected location
        </Text>
        <Text
          style={[styles.footerAddress, { color: colors.darkText }]}
          numberOfLines={2}
        >
          {resolving ? "Updating address..." : address || label}
        </Text>
        <CustomButton
          title="Confirm location"
          onPress={handleConfirm}
          disabled={resolving}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1),
  },
  headerTitle: {
    fontSize: widthToDp(4.5),
    fontWeight: "600",
  },
  headerSpacer: {
    width: widthToDp(11),
  },
  mapWrap: {
    flex: 1,
  },
  searchOverlay: {
    position: "absolute",
    top: heightToDp(1.5),
    left: widthToDp(4),
    right: widthToDp(4),
    zIndex: 2,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: widthToDp(3.5),
    minHeight: heightToDp(6),
  },
  searchInput: {
    flex: 1,
    fontSize: widthToDp(3.8),
    paddingVertical: heightToDp(1.2),
  },
  predictions: {
    marginTop: heightToDp(1),
    maxHeight: heightToDp(32),
    borderRadius: 12,
    overflow: "hidden",
  },
  predictionRow: {
    paddingHorizontal: widthToDp(3.5),
    paddingVertical: heightToDp(1.4),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  predictionMain: {
    fontSize: widthToDp(3.7),
    fontWeight: "600",
  },
  predictionSecondary: {
    fontSize: widthToDp(3.2),
    marginTop: 2,
  },
  currentLocationButton: {
    position: "absolute",
    right: widthToDp(4),
    bottom: heightToDp(2),
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(1.6),
    paddingHorizontal: widthToDp(3.5),
    paddingVertical: heightToDp(1.1),
    borderRadius: 999,
    zIndex: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  currentLocationText: {
    fontFamily: "Poppins",
    fontSize: widthToDp(3.2),
    fontWeight: "600",
  },
  footer: {
    paddingHorizontal: widthToDp(5),
    paddingTop: heightToDp(1.5),
    paddingBottom: heightToDp(1.5),
    gap: heightToDp(1),
  },
  footerLabel: {
    fontSize: widthToDp(3.2),
  },
  footerAddress: {
    fontSize: widthToDp(3.8),
    fontWeight: "500",
    marginBottom: heightToDp(0.5),
  },
});
