import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../components/ui/BackButton";
import CustomButton from "../../components/ui/CustomButton";
import CustomTextInput from "../../components/ui/CustomTextInput";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import supabase from "../../constants/supabase";
import { useColorScheme } from "../../hooks/useColorScheme";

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

export default function NewPasswordScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const [loading, setLoading] = useState(false);

  // Debug: Log when component mounts and check session
  useEffect(() => {
    console.log("NewPasswordScreen mounted");
    console.log("User can now set new password");

    // According to Supabase docs, we need to listen for PASSWORD_RECOVERY event
    // This is the official way to handle password reset flow
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth state change:", event, session);

      if (event === "PASSWORD_RECOVERY") {
        console.log(
          "✅ PASSWORD_RECOVERY event detected - user is in password recovery state"
        );
        console.log("Session during recovery:", session);
        // User is now in password recovery state and can update their password
      } else if (event === "SIGNED_IN" && session) {
        console.log("✅ User signed in successfully");
        console.log("Session after sign in:", session);
      } else if (event === "TOKEN_REFRESHED" && session) {
        console.log("✅ Token refreshed");
        console.log("Session after refresh:", session);
      }
    });

    // Also check current session status
    (async () => {
      console.log("Checking current session status...");
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();
        console.log("Current session check:", {
          session: !!session,
          error: error?.message,
          userId: session?.user?.id,
        });

        if (session) {
          console.log("✅ Current session found - user is authenticated");
        } else {
          console.log("❌ No current session found");
          console.log("Waiting for PASSWORD_RECOVERY event...");
        }
      } catch (err) {
        console.log("❌ Session check error on mount:", err);
      }
    })();

    // Clean up subscription on unmount
    return () => {
      console.log("Cleaning up auth state change listener");
      subscription.unsubscribe();
    };
  }, []);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [passwordStrength, setPasswordStrength] = useState(
    validatePasswordStrength("")
  );

  // Update password strength when password changes
  useEffect(() => {
    setPasswordStrength(validatePasswordStrength(newPassword));
  }, [newPassword]);

  const validateForm = () => {
    let isValid = true;

    // Reset errors
    setPasswordError("");
    setConfirmPasswordError("");

    // Validate new password
    if (!newPassword.trim()) {
      setPasswordError("New password is required");
      isValid = false;
    } else if (!passwordStrength.isValid) {
      setPasswordError("Password does not meet strength requirements");
      isValid = false;
    }

    // Validate confirm password
    if (!confirmPassword.trim()) {
      setConfirmPasswordError("Please confirm your password");
      isValid = false;
    } else if (newPassword !== confirmPassword) {
      setConfirmPasswordError("Passwords do not match");
      isValid = false;
    }

    return isValid;
  };

  const handleUpdatePassword = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      console.log("🚀 Updating password according to Supabase docs...");
      console.log("New password length:", newPassword.length);

      // Check session before attempting to update password
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      console.log("Session check before update:", {
        session: !!session,
        sessionError: sessionError?.message,
        userId: session?.user?.id,
      });

      if (sessionError) {
        console.log("❌ Session error:", sessionError.message);
        Alert.alert("Error", `Session error: ${sessionError.message}`);
        return;
      }

      if (!session) {
        console.log(
          "❌ No session found - user needs to be in password recovery state"
        );
        Alert.alert(
          "Session Required",
          "Please make sure you clicked the password reset link from your email. If you did, please try again.",
          [
            { text: "OK" },
            {
              text: "Request New Link",
              onPress: () => router.push("/onboarding/forgotPassword"),
            },
          ]
        );
        return;
      }

      console.log("✅ Session found, proceeding with password update");

      // According to Supabase docs, we call updateUser with the session
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        console.log("❌ Password update error:", error.message);
        Alert.alert("Error", error.message);
        return;
      }

      console.log("✅ Password updated successfully:", data);
      Alert.alert(
        "Success",
        "Password updated successfully. You can now login with your new password.",
        [
          {
            text: "OK",
            onPress: () => router.push("/onboarding/passwordResetSuccess"),
          },
        ]
      );
    } catch (error) {
      console.error("Password update exception:", error);
      Alert.alert("Error", "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  // Render password strength indicator
  const renderPasswordStrength = () => {
    if (!newPassword) return null;

    const strengthColors = {
      0: colors.error,
      1: colors.error,
      2: colors.error,
      3: "#FFA500", // Orange
      4: "#FFA500", // Orange
      5: colors.success || "#4CAF50",
      6: colors.success || "#4CAF50",
    };

    const strengthText = {
      0: "Very Weak",
      1: "Very Weak",
      2: "Weak",
      3: "Fair",
      4: "Good",
      5: "Strong",
      6: "Very Strong",
    };

    return (
      <View style={styles.passwordStrengthContainer}>
        <View style={styles.strengthBarContainer}>
          <View
            style={[
              styles.strengthBar,
              {
                width: `${
                  (passwordStrength.strength / passwordStrength.totalChecks) *
                  100
                }%`,
                backgroundColor:
                  strengthColors[
                    passwordStrength.strength as keyof typeof strengthColors
                  ],
              },
            ]}
          />
        </View>
        <Text
          style={[
            styles.strengthText,
            {
              color:
                strengthColors[
                  passwordStrength.strength as keyof typeof strengthColors
                ],
            },
          ]}
        >
          {strengthText[passwordStrength.strength as keyof typeof strengthText]}
        </Text>
      </View>
    );
  };

  // Render password requirements
  const renderPasswordRequirements = () => {
    if (!newPassword) return null;

    const requirements = [
      { key: "hasMinLength", text: "At least 6 characters" },
      { key: "hasCapitalLetter", text: "At least one capital letter" },
      { key: "hasSmallLetter", text: "At least one small letter" },
      { key: "hasSpecialChar", text: "At least one special character" },
      { key: "hasNumeric", text: "At least one number" },
      { key: "hasFourNumeric", text: "At least 4 numeric characters" },
    ];

    return (
      <View style={styles.requirementsContainer}>
        <Text style={[styles.requirementsTitle, { color: colors.darkText }]}>
          Password Requirements:
        </Text>
        {requirements.map((req) => (
          <View key={req.key} style={styles.requirementItem}>
            <Text
              style={[
                styles.requirementIcon,
                {
                  color: passwordStrength.checks[
                    req.key as keyof typeof passwordStrength.checks
                  ]
                    ? colors.success || "#4CAF50"
                    : colors.secondaryText,
                },
              ]}
            >
              {passwordStrength.checks[
                req.key as keyof typeof passwordStrength.checks
              ]
                ? "✓"
                : "○"}
            </Text>
            <Text
              style={[
                styles.requirementText,
                {
                  color: passwordStrength.checks[
                    req.key as keyof typeof passwordStrength.checks
                  ]
                    ? colors.success || "#4CAF50"
                    : colors.secondaryText,
                },
              ]}
            >
              {req.text}
            </Text>
          </View>
        ))}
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
          {/* Header with Back Button */}
          <View style={styles.header}>
            <BackButton size="medium" containerStyle={styles.backButton} />
            <Text style={[styles.headerText, { color: colors.darkText }]}>
              Create New Password
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Enter your new password below
            </Text>
          </View>

          {/* New Password Input */}
          <View style={styles.inputContainer}>
            <CustomTextInput
              label="New Password"
              placeholder="Enter your new password"
              value={newPassword}
              onChangeText={(text) => {
                setNewPassword(text);
                if (passwordError) setPasswordError("");
              }}
              secureTextEntry
              error={passwordError}
            />
            {renderPasswordStrength()}
            {renderPasswordRequirements()}
          </View>

          {/* Confirm Password Input */}
          <View style={styles.inputContainer}>
            <CustomTextInput
              label="Confirm Password"
              placeholder="Confirm your new password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (confirmPasswordError) setConfirmPasswordError("");
              }}
              secureTextEntry
              error={confirmPasswordError}
            />
          </View>

          {/* Update Password Button */}
          <CustomButton
            title={loading ? "Updating..." : "Update Password"}
            variant="primary"
            onPress={handleUpdatePassword}
            containerStyle={styles.updateButton}
            disabled={loading}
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
    paddingHorizontal: widthToDp(4.53), // 17px
    paddingTop: heightToDp(3), // ~24px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    marginBottom: heightToDp(6), // ~48px
  },
  backButton: {
    // position: "absolute",
    // left: 0,
    // top: 0,
    // zIndex: 1,
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
    marginTop: heightToDp(2), // ~16px
  },
  subtitleText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  inputContainer: {
    marginBottom: heightToDp(4), // ~32px
  },
  updateButton: {
    marginBottom: heightToDp(4), // ~32px
  },
  passwordStrengthContainer: {
    marginTop: heightToDp(1), // ~8px
    marginBottom: heightToDp(1), // ~8px
  },
  strengthBarContainer: {
    height: 4,
    backgroundColor: "#E0E0E0",
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: heightToDp(0.5), // ~4px
  },
  strengthBar: {
    height: "100%",
    borderRadius: 2,
  },
  strengthText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  requirementsContainer: {
    marginTop: heightToDp(1), // ~8px
  },
  requirementsTitle: {
    fontSize: widthToDp(3.7), // 14px
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(1), // ~8px
  },
  requirementItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: heightToDp(0.5), // ~4px
  },
  requirementIcon: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "600",
    marginRight: widthToDp(2), // ~8px
    width: widthToDp(4), // ~16px
  },
  requirementText: {
    fontSize: widthToDp(3.2), // 12px
    fontWeight: "400",
    fontFamily: "Poppins",
    flex: 1,
  },
});
