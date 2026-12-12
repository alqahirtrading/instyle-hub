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
import Toast from "react-native-toast-message";
import CustomButton from "../../components/ui/CustomButton";
import CustomTextInput from "../../components/ui/CustomTextInput";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { clearProfileError } from "../../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

interface CustomerProfileData {
  // Basic Information
  name: string;
  phone: string;

  // Optional fields
  profilePicture?: string;
  deliveryAddress?: string;
  city?: string;
  country?: string;
}

export default function CustomerRegistrationScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const phoneInputRef = useRef<any>(null);
  const dispatch = useAppDispatch();

  // Get user type from navigation params
  const params = useLocalSearchParams();
  const userType = params.userType as string;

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

  // Get phone number from auth state
  const { phoneNumber, isGuest } = useAppSelector((state) => state.auth);
  const hasRealSession = Boolean(
    isAuthenticated && user?.id && user.id !== "guest" && !isGuest,
  );

  const [formData, setFormData] = useState<CustomerProfileData>({
    name: "",
    phone: phoneNumber || "", // Pre-fill from auth state
    deliveryAddress: "",
    city: "",
    country: "",
  });

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Clear any stale auth/profile errors from earlier screens
  useEffect(() => {
    dispatch(clearProfileError());
    setFormError("");
  }, [dispatch]);

  // Keep phone field in sync if auth phone arrives slightly later
  useEffect(() => {
    if (phoneNumber && !formData.phone) {
      setFormData((prev) => ({ ...prev, phone: phoneNumber }));
    }
  }, [phoneNumber, formData.phone]);

  // Check if user already has a profile when component mounts
  useEffect(() => {
    if (!hasRealSession) {
      // User not authenticated, navigate to login
      router.replace("/onboarding/login");
      return;
    }

    // Check if user already has a profile
    if (userProfile) {
      // User already has a profile, navigate to main app
      router.replace("/(tabs)");
      return;
    }

    // Check if user type is provided
    if (!userType || userType !== "customer") {
      // No user type provided or wrong type, navigate to login instead of UserType
      // This handles cases where network failures might have caused loss of user type
      router.replace("/onboarding/login");
      return;
    }

    // Only re-check profile when we believe one already exists
    if (needsProfile === false) {
      checkProfile();
    }
  }, [
    hasRealSession,
    userProfile,
    needsProfile,
    checkProfile,
    userType,
  ]);

  // Email removed for phone-based registration

  // Navigate to main app if profile is created successfully
  useEffect(() => {
    if (userProfile && !needsProfile) {
      router.replace("/(tabs)");
    }
  }, [userProfile, needsProfile]);

  const validateForm = () => {
    if (!formData.name.trim()) {
      const message = "Full Name is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    if (!formData.phone.trim()) {
      const message = "Phone Number is required";
      setFormError(message);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: message,
        position: "top",
      });
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    // Clear previous errors
    setFormError("");

    // Validate required fields
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Create user profile using the new action with customer fields
      await createProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        address: formData.deliveryAddress?.trim() || "",
        is_client: true, // customer is a client
        user_type: "customer",
        // Do not send email in phone-based signup
        city: formData.city?.trim() || null,
        country: formData.country?.trim() || null,
      });

      // Profile creation successful - navigation will be handled by useEffect
    } catch (error) {
      console.error("CustomerRegistration error:", error);
      setFormError(
        error instanceof Error
          ? error.message
          : "Failed to create customer profile"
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
              Add your details to start shopping
            </Text>
          </View>

          {/* Form Fields */}
          <View style={styles.formContainer}>
            <Text style={[styles.sectionTitle, { color: colors.darkText }]}>
              Basic Information
            </Text>

            <CustomTextInput
              label="Full Name"
              placeholder="Enter your full name"
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              autoCapitalize="words"
              autoCorrect={false}
            />

            {/* Email field removed for phone-only registration */}

            {/* Phone number: read-only for phone OTP, editable for Google/Apple */}
            {phoneNumber ? (
              <>
                <CustomTextInput
                  label="Phone Number"
                  placeholder="Enter your phone number"
                  value={formData.phone}
                  editable={false}
                  style={{ backgroundColor: colors.background, opacity: 0.7 }}
                  containerStyle={styles.phoneInputContainer}
                />
                <Text style={[styles.helperText, { color: colors.darkText }]}>
                  Phone number from your login (cannot be changed)
                </Text>
              </>
            ) : (
              <>
                <CustomTextInput
                  label="Phone Number"
                  placeholder="Enter your phone number"
                  value={formData.phone}
                  onChangeText={(text) =>
                    setFormData({ ...formData, phone: text })
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="phone-pad"
                  containerStyle={styles.phoneInputContainer}
                />
                <Text style={[styles.helperText, { color: colors.darkText }]}>
                  Please add your phone number
                </Text>
              </>
            )}

            <Text
              style={[
                styles.optionalSectionTitle,
                { color: colors.secondaryText },
              ]}
            >
              Optional (Can be added later)
            </Text>

            <CustomTextInput
              label="Delivery Address"
              placeholder="Enter your delivery address (optional)"
              value={formData.deliveryAddress || ""}
              onChangeText={(text) =>
                setFormData({ ...formData, deliveryAddress: text })
              }
              autoCapitalize="words"
              autoCorrect={false}
              multiline
              numberOfLines={2}
            />

            <CustomTextInput
              label="City"
              placeholder="Enter your city (optional)"
              value={formData.city || ""}
              onChangeText={(text) => setFormData({ ...formData, city: text })}
              autoCapitalize="words"
              autoCorrect={false}
            />

            <CustomTextInput
              label="Country"
              placeholder="Enter your country (optional)"
              value={formData.country || ""}
              onChangeText={(text) =>
                setFormData({ ...formData, country: text })
              }
              autoCapitalize="words"
              autoCorrect={false}
            />
          </View>

          {/* Error Message */}
          {formError ? (
            <View style={styles.errorContainer}>
              <Text style={[styles.errorText, { color: colors.error }]}>
                {formError}
              </Text>
            </View>
          ) : null}

          {/* Submit Button */}
          <CustomButton
            title={isSubmitting ? "Completing Profile..." : "Complete Profile"}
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
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
  },
  subtitleText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginTop: heightToDp(0.5), // 4px
  },
  formContainer: {
    marginBottom: heightToDp(2.5), // ~20px
  },
  sectionTitle: {
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 30,
    marginBottom: heightToDp(2), // 16px
  },
  optionalSectionTitle: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    marginTop: heightToDp(2), // 16px
    marginBottom: heightToDp(1.5), // 12px
  },
  errorContainer: {
    backgroundColor: "#FFEBEE",
    padding: widthToDp(4), // 15px
    borderRadius: 8,
    marginBottom: heightToDp(2), // 16px
  },
  errorText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
    //  lineHeight: 22,
  },
  submitButton: {
    marginTop: heightToDp(2), // 16px
  },
  helperText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5), // 4px
    marginBottom: heightToDp(1), // 8px
    fontStyle: "italic",
  },
  emailInputContainer: {
    // Override the default padding for email input
    paddingVertical: heightToDp(0.75), // 6px instead of 14px
    minHeight: heightToDp(4), // 32px instead of default height
  },
  phoneInputContainer: {
    // Override the default padding for phone input
    paddingVertical: heightToDp(0.75), // 6px instead of 14px
    minHeight: heightToDp(4), // 32px instead of default height
  },
});
