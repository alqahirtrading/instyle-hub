import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useColorScheme } from "@/hooks/useColorScheme";
import { UAE_CONFIG } from "@/src/constants/UAEConfig";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface UAECitySelectorProps {
  onCitySelect: (cityName: string, lat: number, lng: number) => void;
}

export default function UAECitySelector({
  onCitySelect,
}: UAECitySelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleCityPress = (city: (typeof UAE_CONFIG.MAJOR_CITIES)[0]) => {
    onCitySelect(city.name, city.coordinates.lat, city.coordinates.lng);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.darkText }]}>
        Quick Select UAE City
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {UAE_CONFIG.MAJOR_CITIES.map((city) => (
          <TouchableOpacity
            key={city.name}
            style={[
              styles.cityButton,
              {
                backgroundColor: colors.background,
                borderColor: colors.lightGray,
              },
            ]}
            onPress={() => handleCityPress(city)}
          >
            <Text style={[styles.cityName, { color: colors.darkText }]}>
              {city.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: heightToDp(2),
  },
  title: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1),
  },
  scrollContent: {
    paddingHorizontal: widthToDp(1),
  },
  cityButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(2),
    borderRadius: widthToDp(2),
    borderWidth: 1,
    marginHorizontal: widthToDp(1),
    minWidth: widthToDp(20),
    alignItems: "center",
  },
  cityName: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
});
