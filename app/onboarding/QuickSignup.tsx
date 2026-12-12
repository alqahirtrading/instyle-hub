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
import CustomButton from "../../components/ui/CustomButton";
import CustomTextInput from "../../components/ui/CustomTextInput";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import { signup } from "../../src/actions/authActions";
import { useAppDispatch } from "../../src/store/hooks";

// Password strength validation function
const validatePasswordStrength = (password: string) => {
  const checks = {
    hasMinLength: password.length >= 6,
    hasCapitalLetter: /[A-Z]/.test(password),
    hasSmallLetter: /[a-z]/.test(password),
    hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    hasNumeric: /\d/.test(password),
    hasFourNumeric: (password.match(/\d/g) || []).length >= 4,
  };

  const passedChecks = Object.values(checks).filter(Boolean).length;
  const totalChecks = Object.keys(checks).length;

  return {
    isValid: passedChecks === totalChecks,
    checks,
    strength: passedChecks,
    totalChecks,
  };
};

interface QuickSignupData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export default function QuickSignupScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();

  // Use the new user profile hook
  const {
    user,
    userProfile,
    loading,
    error,
    isAuthenticated,
    needsProfile,
    hasProfile,
  } = useUserProfile();

  const [formData, setFormData] = useState<QuickSignupData>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(
    validatePasswordStrength("")
  );

  // Check if user already has a profile when component mounts
  useEffect(() => {
    if (isAuthenticated && user) {
      if (userProfile) {
        // User already has a profile, navigate to main app
        router.replace("/(tabs)");
      } else if (needsProfile) {
        // User needs to complete profile, navigate to login instead of UserType
        // This handles cases where network failures might have caused issues
        router.replace("/onboarding/login");
      }
    }
  }, [isAuthenticated, user, userProfile, needsProfile]);

  // Update password strength when password changes
  useEffect(() => {
    setPasswordStrength(validatePasswordStrength(formData.password));
  }, [formData.password]);

  const validateForm = () => {
    if (!formData.name.trim()) {
      setFormError("Full Name is required");
      return false;
    }

    if (!formData.email.trim()) {
      setFormError("Email Address is required");
      return false;
    }

    if (!formData.password.trim()) {
      setFormError("Password is required");
      return false;
    }

    // Validate password strength
    if (!passwordStrength.isValid) {
      setFormError(
        "Please ensure your password meets all strength requirements"
      );
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setFormError("Passwords do not match");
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
      // Create account with basic information
      await dispatch(
        signup({
          email: formData.email.trim(),
          password: formData.password,
        })
      );

      // If successful, user will be redirected to complete profile
      // The navigation will be handled by the login screen's useEffect
    } catch (error) {
      console.error("QuickSignup error:", error);
      setFormError(
        error instanceof Error ? error.message : "Failed to create account"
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

  const handleBackToLogin = () => {
    router.replace("/onboarding/login");
  };

  // Render password strength indicator
  const renderPasswordStrength = () => {
    if (!formData.password) return null;

    const { checks, strength, totalChecks } = passwordStrength;

    return (
      <View style={styles.passwordStrengthContainer}>
        <Text
          style={[styles.passwordStrengthTitle, { color: colors.darkText }]}
        >
          Password Strength: {strength}/{totalChecks}
        </Text>
        <View style={styles.strengthBarContainer}>
          <View style={styles.strengthBar}>
            <View
              style={[
                styles.strengthBarFill,
                {
                  width: `${(strength / totalChecks) * 100}%`,
                  backgroundColor:
                    strength === totalChecks
                      ? colors.success
                      : strength >= 4
                      ? colors.warning
                      : colors.error,
                },
              ]}
            />
          </View>
        </View>
        <View style={styles.requirementsList}>
          <Text
            style={[
              styles.requirementText,
              { color: checks.hasMinLength ? colors.success : colors.error },
            ]}
          >
            ✓ At least 6 characters
          </Text>
          <Text
            style={[
              styles.requirementText,
              {
                color: checks.hasCapitalLetter ? colors.success : colors.error,
              },
            ]}
          >
            ✓ Capital letter
          </Text>
          <Text
            style={[
              styles.requirementText,
              { color: checks.hasSmallLetter ? colors.success : colors.error },
            ]}
          >
            ✓ Small letter
          </Text>
          <Text
            style={[
              styles.requirementText,
              { color: checks.hasSpecialChar ? colors.success : colors.error },
            ]}
          >
            ✓ Special character
          </Text>
          <Text
            style={[
              styles.requirementText,
              { color: checks.hasFourNumeric ? colors.success : colors.error },
            ]}
          >
            ✓ 4 numeric characters
          </Text>
        </View>
      </View>
    );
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
              Quick Signup
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Create your merchant account quickly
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

            <CustomTextInput
              label="Email Address"
              placeholder="Enter your email address"
              value={formData.email}
              onChangeText={(text) => setFormData({ ...formData, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <CustomTextInput
              label="Password"
              placeholder="Enter your password"
              value={formData.password}
              onChangeText={(text) =>
                setFormData({ ...formData, password: text })
              }
              secureTextEntry
              showPasswordToggle={true}
              autoCapitalize="none"
              autoCorrect={false}
            />

            {/* Password Strength Indicator */}
            {renderPasswordStrength()}

            <CustomTextInput
              label="Confirm Password"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChangeText={(text) =>
                setFormData({ ...formData, confirmPassword: text })
              }
              secureTextEntry
              showPasswordToggle={true}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={[styles.infoText, { color: colors.secondaryText }]}>
              You'll be able to complete your business details and verification
              after creating your account.
            </Text>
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
            title={isSubmitting ? "Creating Account..." : "Create Account"}
            variant="primary"
            onPress={handleSubmit}
            containerStyle={styles.submitButton}
            disabled={isSubmitting}
          />

          {/* Back to Login */}
          <TouchableOpacity
            style={styles.backToLoginContainer}
            onPress={handleBackToLogin}
          >
            <Text style={[styles.backToLoginText, { color: colors.primary }]}>
              Back to Login
            </Text>
          </TouchableOpacity>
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
  passwordStrengthContainer: {
    marginTop: heightToDp(1), // 8px
    marginBottom: heightToDp(1), // 8px
  },
  passwordStrengthTitle: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5), // 4px
  },
  strengthBarContainer: {
    marginBottom: heightToDp(1), // 8px
  },
  strengthBar: {
    height: 4,
    backgroundColor: "#E5E5E5",
    borderRadius: 2,
    overflow: "hidden",
  },
  strengthBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  requirementsList: {
    gap: heightToDp(0.25), // 2px
  },
  requirementText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  infoText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 22,
    marginTop: heightToDp(1.5), // 12px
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
    // lineHeight: 22,
  },
  submitButton: {
    marginBottom: heightToDp(2), // 16px
  },
  backToLoginContainer: {
    alignSelf: "center",
  },
  backToLoginText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    //  lineHeight: 24,
  },
});
