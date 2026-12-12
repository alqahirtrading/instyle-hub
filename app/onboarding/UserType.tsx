import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { imagePath } from "../../assets/images/imagepath";
import CustomButton from "../../components/ui/CustomButton";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";

export type UserType = "customer" | "merchant";

export default function UserTypeScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  // Use the new user profile hook
  const { user, userProfile, isAuthenticated, needsProfile } = useUserProfile();

  const [selectedUserType, setSelectedUserType] = useState<UserType | null>(
    null
  );

  // Check if user already has a profile when component mounts
  useEffect(() => {
    if (!isAuthenticated || !user || user.id === "guest") {
      // User not authenticated, navigate to login
      router.replace("/onboarding/login");
      return;
    }

    // Check if user already has a profile
    if (userProfile) {
      // User already has a profile, navigate based on user type
      if (userProfile.user_type === "merchant") {
        router.replace("/(tabs)/dashboard");
      } else {
        router.replace("/(tabs)");
      }
      return;
    }
  }, [isAuthenticated, user, userProfile]);

  const handleUserTypeSelection = (userType: UserType) => {
    setSelectedUserType(userType);
  };

  const handleContinue = () => {
    if (selectedUserType) {
      // Navigate to appropriate registration screen based on user type
      if (selectedUserType === "merchant") {
        router.push({
          pathname: "/onboarding/MerchantRegistration",
          params: { userType: selectedUserType },
        });
      } else {
        router.push({
          pathname: "/onboarding/CustomerRegistration",
          params: { userType: selectedUserType },
        });
      }
    }
  };

  const handleBack = () => {
    router.replace("/onboarding/login");
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.headerText, { color: colors.darkText }]}>
              Choose Your Account Type
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Select the type of account that best describes you
            </Text>
          </View>

          {/* User Type Selection */}
          <View style={styles.userTypeContainer}>
            {/* Customer Option */}
            <TouchableOpacity
              style={[
                styles.userTypeCard,
                {
                  backgroundColor: colors.background,
                  borderColor:
                    selectedUserType === "customer"
                      ? colors.primary
                      : colors.borderColor,
                  borderWidth: selectedUserType === "customer" ? 2 : 1,
                },
              ]}
              onPress={() => handleUserTypeSelection("customer")}
            >
              <View style={styles.userTypeContent}>
                <View style={styles.iconContainer}>
                  <Image
                    source={imagePath.UserIcon}
                    style={[
                      styles.userTypeIcon,
                      {
                        tintColor:
                          selectedUserType === "customer"
                            ? colors.primary
                            : colors.icon,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.userTypeTitle,
                    {
                      color:
                        selectedUserType === "customer"
                          ? colors.primary
                          : colors.darkText,
                    },
                  ]}
                >
                  I'm a Customer
                </Text>
                <Text
                  style={[
                    styles.userTypeDescription,
                    { color: colors.secondaryText },
                  ]}
                >
                  Shop and discover amazing products
                </Text>
              </View>
              {selectedUserType === "customer" && (
                <View
                  style={[
                    styles.checkmark,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[styles.checkmarkText, { color: colors.buttonText }]}
                  >
                    ✓
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Merchant Option */}
            <TouchableOpacity
              style={[
                styles.userTypeCard,
                {
                  backgroundColor: colors.background,
                  borderColor:
                    selectedUserType === "merchant"
                      ? colors.primary
                      : colors.borderColor,
                  borderWidth: selectedUserType === "merchant" ? 2 : 1,
                },
              ]}
              onPress={() => handleUserTypeSelection("merchant")}
            >
              <View style={styles.userTypeContent}>
                <View style={styles.iconContainer}>
                  <Image
                    source={imagePath.fashionIcon}
                    style={[
                      styles.userTypeIcon,
                      {
                        tintColor:
                          selectedUserType === "merchant"
                            ? colors.primary
                            : colors.icon,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.userTypeTitle,
                    {
                      color:
                        selectedUserType === "merchant"
                          ? colors.primary
                          : colors.darkText,
                    },
                  ]}
                >
                  I'm a Merchant
                </Text>
                <Text
                  style={[
                    styles.userTypeDescription,
                    { color: colors.secondaryText },
                  ]}
                >
                  Sell your products and grow your business
                </Text>
              </View>
              {selectedUserType === "merchant" && (
                <View
                  style={[
                    styles.checkmark,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[styles.checkmarkText, { color: colors.buttonText }]}
                  >
                    ✓
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Continue Button */}
          <CustomButton
            title="Continue"
            variant="primary"
            onPress={handleContinue}
            containerStyle={styles.continueButton}
            disabled={!selectedUserType}
          />

          {/* Back Button */}
          {/* <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Text style={[styles.backButtonText, { color: colors.darkText }]}>
              Back
            </Text>
          </TouchableOpacity> */}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: widthToDp(5.33), // 20px
    paddingTop: heightToDp(3), // ~24px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    marginBottom: heightToDp(4.5), // ~36px
    alignItems: "center",
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
    textAlign: "center",
    marginBottom: heightToDp(1), // 8px
  },
  subtitleText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
  },
  userTypeContainer: {
    marginBottom: heightToDp(4), // ~32px
  },
  userTypeCard: {
    borderRadius: 12,
    padding: widthToDp(5.33), // 20px
    marginBottom: heightToDp(2), // 16px
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: "relative",
  },
  userTypeContent: {
    alignItems: "center",
  },
  iconContainer: {
    width: widthToDp(16), // 60px
    height: widthToDp(16), // 60px
    borderRadius: widthToDp(8), // 30px
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: heightToDp(2), // 16px
  },
  userTypeIcon: {
    width: widthToDp(8), // 30px
    height: widthToDp(8), // 30px
    resizeMode: "contain",
  },
  userTypeTitle: {
    fontSize: widthToDp(4.8), // 18px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 27,
    textAlign: "center",
    marginBottom: heightToDp(0.5), // 4px
  },
  userTypeDescription: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 21,
    textAlign: "center",
  },
  checkmark: {
    position: "absolute",
    top: widthToDp(2.67), // 10px
    right: widthToDp(2.67), // 10px
    width: widthToDp(6.4), // 24px
    height: widthToDp(6.4), // 24px
    borderRadius: widthToDp(3.2), // 12px
    justifyContent: "center",
    alignItems: "center",
  },
  checkmarkText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  continueButton: {
    marginBottom: heightToDp(2), // 16px
  },
  backButton: {
    alignSelf: "center",
    paddingVertical: heightToDp(1), // 8px
    paddingHorizontal: widthToDp(4), // 15px
  },
  backButtonText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
  },
});
