import { router } from "expo-router";
import React from "react";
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
import BackButton from "../../components/ui/BackButton";
import CustomButton from "../../components/ui/CustomButton";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";

export default function passwordResetSuccess() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const handleResetPassword = () => {
    // Handle reset password logic here
    console.log("Reset password pressed");
    router.push("/onboarding/verifyOTP");
  };

  const handleBackToLogin = () => {
    // Handle back to login navigation here
    console.log("Back to login pressed");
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
              Password reset
            </Text>
            <Text
              style={[styles.subtitleText, { color: colors.secondaryText }]}
            >
              Your password has been successfully reset. Click confirm to set a
              new password
            </Text>
          </View>

          {/* Reset Password Button */}
          <CustomButton
            title="Confirm"
            variant="primary"
            onPress={handleBackToLogin}
            containerStyle={styles.resetButton}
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
