import { imagePath } from "@/assets/images/imagepath";
import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomButton from "../components/ui/CustomButton";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";

export default function AskLocationAccess() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleAllowLocationAccess = () => {
    // TODO: Implement location access logic
    console.log("Allow Location Access pressed");
    // For testing, navigate to EnterLocationManually
    router.push("/EnterLocationManually");
  };

  const handleEnterLocationManually = () => {
    router.push("/EnterLocationManually");
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Main Content */}
      <View style={styles.content}>
        {/* Icon and Text Section */}
        <View style={styles.iconTextSection}>
          {/* Location Icon */}
          <View style={styles.iconContainer}>
            <View
              style={[
                styles.iconBackground,
                { backgroundColor: colors.accent + "54" },
              ]}
            >
              <View style={styles.locationIcon}>
                <Image
                  source={imagePath.locationFillIcon}
                  style={{
                    width: widthToDp(9.75),
                    height: widthToDp(9.75),
                    resizeMode: "contain",
                  }}
                />
              </View>
            </View>
          </View>

          {/* Text Section */}
          <View style={styles.textSection}>
            <Text style={[styles.title, { color: colors.darkText }]}>
              What is Your Location?
            </Text>
            <Text style={[styles.description, { color: colors.secondaryText }]}>
              We need to know your location in order to suggest nearby services.
            </Text>
          </View>
        </View>

        {/* Buttons Section */}
        <View style={styles.buttonsSection}>
          {/* Primary Button */}
          <CustomButton
            title="Allow Location Access"
            variant="primary"
            size="medium"
            onPress={handleAllowLocationAccess}
            containerStyle={styles.primaryButton}
          />

          {/* Secondary Button */}
          <CustomButton
            title="Enter Location Manually"
            variant="outline"
            size="medium"
            onPress={handleEnterLocationManually}
            containerStyle={styles.secondaryButton}
            textStyle={{ color: colors.primary }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  iconTextSection: {
    alignItems: "center",
    gap: heightToDp(3), // 24px gap
    marginBottom: heightToDp(6), // 48px gap
  },
  iconContainer: {
    alignItems: "center",
  },
  iconBackground: {
    width: widthToDp(21.33), // 80px
    height: widthToDp(21.33), // 80px
    borderRadius: widthToDp(21.33) / 2, // 40px radius
    justifyContent: "center",
    alignItems: "center",
  },
  locationIcon: {
    width: widthToDp(9.75), // 36.57px
    height: widthToDp(9.75), // 36.57px
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  locationPinTop: {
    width: widthToDp(6.3), // 23.62px
    height: widthToDp(7.5), // 28.19px
    borderRadius: widthToDp(6.3) / 2, // 11.81px radius
    position: "absolute",
    top: 0,
  },
  locationPinBottom: {
    width: widthToDp(7.3), // 27.43px
    height: widthToDp(2.4), // 9.71px
    borderRadius: widthToDp(1.2), // 4.855px radius
    position: "absolute",
    bottom: 0,
  },
  textSection: {
    alignItems: "center",
    gap: heightToDp(1), // 8px gap
  },
  title: {
    fontFamily: "Poppins",
    fontWeight: "700",
    fontSize: widthToDp(6.4), // 24px
    // lineHeight: widthToDp(9.6), // 36px (1.5em)
    textAlign: "center",
  },
  description: {
    fontFamily: "Poppins",
    fontWeight: "400",
    fontSize: widthToDp(4.27), // 16px
    // lineHeight: widthToDp(6.67), // 25px (1.5625em)
    textAlign: "center",
    letterSpacing: 0.2, // 1.25%
    maxWidth: widthToDp(89.33), // 335px
  },
  buttonsSection: {
    alignItems: "center",
    gap: heightToDp(4), // 32px gap
  },
  primaryButton: {
    width: widthToDp(89.33), // 335px
  },
  secondaryButton: {
    width: widthToDp(89.33), // 335px
  },
  homeIndicator: {
    width: widthToDp(35.73), // 134px
    height: heightToDp(0.6), // 5px
    backgroundColor: "#000000",
    borderRadius: heightToDp(0.6) / 2, // 2.5px radius
    alignSelf: "center",
    marginBottom: heightToDp(2.5), // 21px
  },
});
