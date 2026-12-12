import { imagePath } from "@/assets/images/imagepath";
import { router } from "expo-router";
import React, { useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SearchBar from "../components/SearchBar";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

export default function EnterLocationManually() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [searchText, setSearchText] = useState("");

  const handleBackPress = () => {
    router.back();
  };

  const handleUseCurrentLocation = () => {
    // TODO: Implement current location logic
    console.log("Use current location pressed");
  };

  const handleSearch = (text: string) => {
    setSearchText(text);
    // TODO: Implement location search logic
    console.log("Searching for:", text);
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={handleBackPress}>
          <Image
            source={imagePath.backButton}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.darkText }]}>
          Enter Your Location
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <SearchBar
          placeholder="Find your location"
          value={searchText}
          hideIcons={true}
          onChangeText={setSearchText}
          onSearch={handleSearch}
        />
      </View>

      {/* Use Current Location Section */}
      <View style={styles.currentLocationSection}>
        <TouchableOpacity
          style={styles.currentLocationButton}
          onPress={handleUseCurrentLocation}
          activeOpacity={0.8}
        >
          <View style={styles.currentLocationContent}>
            <Image
              source={imagePath.locationArrowIcon}
              style={styles.locationArrowIcon}
              resizeMode="contain"
            />
            <Text
              style={[styles.currentLocationText, { color: colors.darkText }]}
            >
              Use my current location
            </Text>
          </View>
        </TouchableOpacity>

        {/* Divide */}
      </View>

      {/* Results Area - Empty for now */}
      <View style={styles.resultsArea}>
        {/* TODO: Add location search results here */}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingVertical: heightToDp(2), // 16px
    marginTop: heightToDp(1), // 4px
  },
  backButton: {
    width: widthToDp(11.73), // 44px
    height: widthToDp(11.73), // 44px
    justifyContent: "center",
    alignItems: "center",
    marginRight: widthToDp(3.2), // 12px
  },
  backIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4), // 24px
    // lineHeight: widthToDp(9.6), // 36px (1.5em)
    flex: 1,
  },
  searchContainer: {},
  currentLocationSection: {
    paddingHorizontal: widthToDp(5.33), // 20px
    marginTop: heightToDp(4), // 16px
  },
  currentLocationButton: {
    marginBottom: heightToDp(4), // 16px
  },
  currentLocationContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: widthToDp(3.2), // 12px
    paddingBottom: heightToDp(2), // 16px
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  locationArrowIcon: {
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
    tintColor: "#115740", // Primary color for the icon
  },
  currentLocationText: {
    fontFamily: "Poppins",
    fontWeight: "500",
    fontSize: widthToDp(4.27), // 16px
    // lineHeight: widthToDp(6.4), // 24px (1.5em)
    letterSpacing: 0.2, // 1.25%
  },
  divider: {
    height: 1,
    width: "100%",
  },
  resultsArea: {
    flex: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    marginTop: heightToDp(4), // 16px
  },
});
