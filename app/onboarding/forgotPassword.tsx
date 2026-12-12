import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
import { useColorScheme } from "../../hooks/useColorScheme";
import { forgotPassword } from "../../src/actions/authActions";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

export default function ForgotPasswordScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((state) => state.auth);

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleResetPassword = async () => {
    // Reset previous errors
    setEmailError("");

    // Validate email
    if (!email.trim()) {
      setEmailError("Email is required");
      return;
    }

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    try {
      const result = await dispatch(forgotPassword({ email }));

      if (forgotPassword.fulfilled.match(result)) {
        // Success - show success message and navigate back to login
        Alert.alert("Success", result.payload.message, [
          {
            text: "OK",
            onPress: () => router.push("/onboarding/login"),
          },
        ]);
      } else if (forgotPassword.rejected.match(result)) {
        // Error - show error message
        Alert.alert(
          "Error",
          result.payload || "Failed to send password reset email"
        );
      }
    } catch (error) {
      Alert.alert("Error", "An unexpected error occurred");
    }
  };

  const handleBackToLogin = () => {
    router.push("/onboarding/login");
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
              Forgot Password
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Enter your email address to reset your password
            </Text>
          </View>

          {/* Email Input */}
          <View style={styles.inputContainer}>
            <CustomTextInput
              label="Email"
              placeholder="Enter your email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(""); // Clear error when user types
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={emailError}
            />
          </View>

          {/* Loading Indicator */}
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text
                style={[styles.loadingText, { color: colors.secondaryText }]}
              >
                Sending password reset email...
              </Text>
            </View>
          )}

          {/* Reset Password Button */}
          <CustomButton
            title={loading ? "Sending..." : "Reset Password"}
            variant="primary"
            onPress={handleResetPassword}
            containerStyle={styles.resetButton}
            disabled={loading}
          />

          {/* Back to Login Link */}
          <View style={styles.backToLoginContainer}>
            <Text
              style={[styles.backToLoginText, { color: colors.secondaryText }]}
            >
              Remember your password?{" "}
              <Text
                style={[styles.backToLoginLink, { color: colors.primary }]}
                onPress={handleBackToLogin}
              >
                Back to Login
              </Text>
            </Text>
          </View>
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
    // alignItems: "center",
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
    // textAlign: "center",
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
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: heightToDp(2), // ~16px
    paddingVertical: heightToDp(1), // ~8px
  },
  loadingText: {
    marginLeft: widthToDp(2.67), // ~10px
    fontSize: widthToDp(3.73), // ~14px
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  resetButton: {
    marginBottom: heightToDp(4), // ~32px
  },
  backToLoginContainer: {
    alignItems: "center",
    marginTop: "auto",
    paddingTop: heightToDp(2), // 16px
  },
  backToLoginText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
  },
  backToLoginLink: {
    fontWeight: "600",
  },
});
