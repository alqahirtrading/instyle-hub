import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PhoneInput from "../../components/PhoneInput";
import CustomButton from "../../components/ui/CustomButton";
import CustomTextInput from "../../components/ui/CustomTextInput";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { UserType } from "./UserType";

export default function CreateUserScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const phoneInputRef = useRef<any>(null);

  // Get user type from navigation params
  const params = useLocalSearchParams();
  const userType = params.userType as UserType;

  // Use the new user profile hook
  const {
    user,
    userProfile,
    error,
    isAuthenticated,
    needsProfile,
    hasProfile,
    createProfile,
    checkProfile,
  } = useUserProfile();

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check if user already has a profile when component mounts
  useEffect(() => {
    if (!isAuthenticated || !user) {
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

    // Check if user type is provided
    if (!userType) {
      // No user type provided, navigate to login instead of UserType
      // This handles cases where network failures might have caused loss of user type
      router.replace("/onboarding/login");
      return;
    }

    // Check profile status if not already determined
    if (!needsProfile) {
      checkProfile();
    }
  }, [
    isAuthenticated,
    user,
    userProfile,
    needsProfile,
    checkProfile,
    userType,
  ]);

  // Navigate to main app if profile is created successfully
  useEffect(() => {
    if (userProfile && !needsProfile) {
      // Navigate based on user type
      if (userProfile.user_type === "merchant") {
        router.replace("/(tabs)/dashboard");
      } else {
        router.replace("/(tabs)");
      }
    }
  }, [userProfile, needsProfile]);

  const handleSubmit = async () => {
    // Clear previous errors
    setFormError("");

    // Validate fields
    if (!name.trim()) {
      setFormError("Name is required");
      return;
    }

    if (!address.trim()) {
      setFormError("Address is required");
      return;
    }

    if (!phone.trim()) {
      setFormError("Phone number is required");
      return;
    }

    // Validate phone number using PhoneInput component
    // if (phoneInputRef.current && !phoneInputRef.current.isValidNumber(phone)) {
    //   setFormError("Please enter a valid phone number");
    //   return;
    // }

    setIsSubmitting(true);

    try {
      // Create user profile using the new action with user type fields
      await createProfile({
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        is_client: userType === "customer",
        user_type: userType,
      });

      // Profile creation successful - navigation will be handled by useEffect
    } catch (error) {
      console.error("CreateUser error:", error);
      setFormError(
        error instanceof Error ? error.message : "Failed to create user profile"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show error messages
  useEffect(() => {
    if (error) {
      setFormError(error);
    }
  }, [error]);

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
              Complete Your Profile
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Please provide your information to complete your {userType}{" "}
              profile
            </Text>
          </View>

          {/* Form Fields */}
          <View style={styles.formContainer}>
            {/* Name Input */}
            <CustomTextInput
              label="Full Name"
              placeholder="Enter your full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoCorrect={false}
            />

            {/* Address Input */}
            <CustomTextInput
              label="Address"
              placeholder="Enter your address"
              value={address}
              onChangeText={setAddress}
              autoCapitalize="words"
              autoCorrect={false}
            />

            {/* Phone Input */}
            <PhoneInput
              ref={phoneInputRef}
              label="Phone Number"
              placeholder="Enter your phone number"
              value={phone}
              onChangeText={setPhone}
              onChangeFormattedText={setPhone}
            />
          </View>

          {/* Error Message */}
          {formError ? (
            <View style={styles.errorContainer}>
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {formError}
              </Text>
            </View>
          ) : null}

          {/* Submit Button */}
          <CustomButton
            title={isSubmitting ? "Creating Profile..." : "Create Profile"}
            variant="primary"
            onPress={handleSubmit}
            containerStyle={styles.submitButton}
            disabled={isSubmitting}
          />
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
  formContainer: {
    marginBottom: heightToDp(3), // ~24px
  },
  errorContainer: {
    marginTop: heightToDp(1), // 8px
    marginBottom: heightToDp(2), // 16px
  },
  errorText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "400",
    fontFamily: "Poppins",
    //  lineHeight: 20,
    textAlign: "center",
  },
  submitButton: {
    marginTop: heightToDp(2), // 16px
  },
});
