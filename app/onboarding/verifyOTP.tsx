import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import VerificationModal from "../../components/VerificationModal";
import CustomButton from "../../components/ui/CustomButton";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import {
  restoreDeletedCustomerAccount,
  startFreshCustomerProfile,
  verifyPhoneOTP,
} from "../../src/actions/authActions";
import { OneSignalSetup } from "../../src/services/oneSignalSetup";
import { pushNotificationService } from "../../src/services/pushNotificationService";
import { clearOtpError } from "../../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

export default function VerifyOTPScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();

  const {
    phoneNumber,
    otpError,
    loading,
    isAuthenticated,
    user,
    needsProfile,
    isInSignupProcess,
    deletedAccountOffer,
  } = useAppSelector((state) => state.auth);
  const [resolvingDeletedAccount, setResolvingDeletedAccount] = useState(false);
  const deletedOfferHandledRef = useRef(false);

  // Use useUserProfile hook to get the latest profile data
  const { userProfile } = useUserProfile();

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasCheckedNotificationPermission, setHasCheckedNotificationPermission] = useState(false);
  const [errorModal, setErrorModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    title: "",
    message: "",
  });
  const inputRefs = useRef<TextInput[]>([]);
  const hasNavigatedRef = useRef(false);

  // Clear any stuck loading/error states when component mounts
  useEffect(() => {
    console.log("Verify OTP screen mounted, clearing any stuck states...");
    dispatch(clearOtpError());
    // Reset local verification state
    setIsVerifying(false);
  }, []);

  // Countdown timer for resend OTP
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    } else {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Auto-focus next input when typing
  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle backspace
  const handleKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Verify OTP
  const handleVerifyOTP = async () => {
    const otpString = otp.join("");

    if (otpString.length !== 6) {
      Alert.alert("Error", "Please enter the complete 6-digit OTP");
      return;
    }

    if (!phoneNumber) {
      Alert.alert("Error", "Phone number not found. Please try again.");
      return;
    }

    // Set local verifying state
    setIsVerifying(true);
    dispatch(clearOtpError());

    try {
      const result = await dispatch(
        verifyPhoneOTP({
          phone: phoneNumber,
          token: otpString,
        })
      );

      if (verifyPhoneOTP.fulfilled.match(result)) {
        // Mark OTP as verified - this will trigger navigation
        console.log("OTP verified successfully");
        setOtpVerified(true);
        // Don't reset isVerifying here - let it stay true during navigation
        // This keeps the button in loading state during transition
      } else {
        // Reset verifying state on error
        setIsVerifying(false);
      }
    } catch (error) {
      // Reset verifying state on error
      setIsVerifying(false);
    }
  };

  // Soft-deleted account: restore within grace, or start fresh
  useEffect(() => {
    if (!otpVerified || !deletedAccountOffer || deletedOfferHandledRef.current) {
      return;
    }
    if (resolvingDeletedAccount) return;

    deletedOfferHandledRef.current = true;

    const runFresh = async () => {
      setResolvingDeletedAccount(true);
      const result = await dispatch(startFreshCustomerProfile());
      setResolvingDeletedAccount(false);
      if (startFreshCustomerProfile.fulfilled.match(result)) {
        hasNavigatedRef.current = true;
        router.replace("/onboarding/UserType");
      } else {
        deletedOfferHandledRef.current = false;
        Alert.alert(
          "Error",
          (result as any).payload || "Could not start a fresh profile",
        );
      }
    };

    if (deletedAccountOffer === "fresh") {
      Alert.alert(
        "Start fresh",
        "Your previous account restore window has ended. We'll set up a fresh profile for you.",
        [{ text: "Continue", onPress: () => runFresh() }],
        { cancelable: false },
      );
      return;
    }

    Alert.alert(
      "Welcome back",
      "We already found some data. Would you like to use that?",
      [
        {
          text: "No, start fresh",
          style: "destructive",
          onPress: () => runFresh(),
        },
        {
          text: "Yes, restore",
          onPress: async () => {
            setResolvingDeletedAccount(true);
            const result = await dispatch(restoreDeletedCustomerAccount());
            setResolvingDeletedAccount(false);
            if (restoreDeletedCustomerAccount.fulfilled.match(result)) {
              // Allow normal navigation via profile
              deletedOfferHandledRef.current = true;
            } else {
              deletedOfferHandledRef.current = false;
              Alert.alert(
                "Error",
                (result as any).payload || "Could not restore account",
              );
            }
          },
        },
      ],
      { cancelable: false },
    );
  }, [otpVerified, deletedAccountOffer, resolvingDeletedAccount, dispatch]);

  // Navigate after successful OTP verification based on auth state and user role
  useEffect(() => {
    if (hasNavigatedRef.current || !otpVerified) return;
    // Wait until soft-delete restore/fresh is resolved
    if (deletedAccountOffer || resolvingDeletedAccount) return;

    // Navigate when authenticated
    if (isAuthenticated && user) {
      // If we know profile is required, send user to user type / profile flow
      if (needsProfile === true) {
        hasNavigatedRef.current = true;
        console.log("OTP verified - navigating to UserType (needs profile)");
        router.replace("/onboarding/UserType");
        return;
      }

      // If user profile is available, navigate based on user type
      if (userProfile) {
        hasNavigatedRef.current = true;
        if (userProfile.user_type === "merchant") {
          // Merchants go to Dashboard screen
          console.log("OTP verified - navigating to merchant dashboard");
          router.replace("/(tabs)/dashboard");
        } else {
          // Customers go to main app (index)
          console.log("OTP verified - navigating to customer app");
          router.replace("/(tabs)");
        }
        return;
      }

      // If profile is not loaded yet, wait a bit for it to load
      // This handles the case where profile is being fetched
      const profileCheckTimeout = setTimeout(() => {
        if (hasNavigatedRef.current) return;
        
        // If profile still not available after timeout, navigate to home
        // The destination screen will handle role-based redirect if needed
        hasNavigatedRef.current = true;
        console.log("OTP verified - navigating to app (profile not loaded yet)");
        router.replace("/(tabs)");
      }, 1000); // Wait 1 second for profile to load

      return () => clearTimeout(profileCheckTimeout);
    }
  }, [
    otpVerified,
    isAuthenticated,
    user,
    needsProfile,
    userProfile, // Added userProfile to navigate based on role
    deletedAccountOffer,
    resolvingDeletedAccount,
  ]);

  // Check and request notification permissions after successful login
  useEffect(() => {
    const checkAndRequestNotificationPermission = async () => {
      // Only check once per login session
      if (hasCheckedNotificationPermission || !otpVerified || !isAuthenticated || !user) {
        return;
      }

      try {
        // Check current permission status
        const { status } = await Notifications.getPermissionsAsync();
        
        // If already granted, no need to ask
        if (status === "granted") {
          setHasCheckedNotificationPermission(true);
          return;
        }

        // Mark as checked to prevent multiple dialogs
        setHasCheckedNotificationPermission(true);

        // Show permission request dialog
        Alert.alert(
          "Enable Push Notifications",
          "Stay updated with order status, promotions, and more. Enable push notifications?",
          [
            {
              text: "Not Now",
              style: "cancel",
              onPress: () => {
                // User declined, continue silently
                console.log("User declined notification permission");
              },
            },
            {
              text: "Enable",
              onPress: async () => {
                // User consented, request permissions
                try {
                  // Request Expo push notification permissions
                  await pushNotificationService.registerWithConsent(user.id);
                  
                  // Request OneSignal permissions
                  await OneSignalSetup.requestPermissionsWithConsent(user.id);
                } catch (error) {
                  console.error("Error requesting notification permissions:", error);
                }
              },
            },
          ],
          { cancelable: false }
        );
      } catch (error) {
        console.error("Error checking notification permissions:", error);
        setHasCheckedNotificationPermission(true); // Mark as checked even on error
      }
    };

    checkAndRequestNotificationPermission();
  }, [otpVerified, isAuthenticated, user, hasCheckedNotificationPermission]);

  // Resend OTP
  const handleResendOTP = async () => {
    if (!canResend || !phoneNumber) return;

    setResendTimer(60);
    setCanResend(false);
    setOtp(["", "", "", "", "", ""]);

    // Focus first input
    inputRefs.current[0]?.focus();

    // Dispatch resend action (you might want to create a separate action for this)
    Alert.alert("OTP Sent", "A new OTP has been sent to your phone number");
  };

  // Show OTP errors in a modal similar to login screen
  useEffect(() => {
    if (!otpError) return;

    const lower = otpError.toLowerCase();
    const isTokenExpired =
      lower.includes("token expired") || lower.includes("jwt expired");

    if (isTokenExpired) {
      setErrorModal({
        visible: true,
        title: "OTP Expired",
        message:
          "Your OTP has expired. Please request a new code and try again.",
      });
    } else {
      setErrorModal({
        visible: true,
        title: "OTP Error",
        message:
          otpError ||
          "Something went wrong while verifying your code. Please try again.",
      });
    }

    // Clear Redux error so it doesn't keep re-triggering
    dispatch(clearOtpError());
  }, [otpError, dispatch]);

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
              Verify OTP
            </Text>
            <Text
              style={[styles.subHeaderText, { color: colors.secondaryText }]}
            >
              Enter the 6-digit code sent to
            </Text>
            <Text style={[styles.phoneText, { color: colors.primary }]}>
              {phoneNumber}
            </Text>
          </View>

          {/* OTP Input Fields */}
          <View style={styles.otpContainer}>
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => {
                  if (ref) inputRefs.current[index] = ref;
                }}
                style={[
                  styles.otpInput,
                  {
                    borderColor: otpError ? colors.error : colors.borderColor,
                    color: colors.darkText,
                  },
                ]}
                value={digit}
                onChangeText={(value) => handleOtpChange(value, index)}
                onKeyPress={({ nativeEvent }) =>
                  handleKeyPress(nativeEvent.key, index)
                }
                keyboardType="numeric"
                maxLength={1}
                textAlign="center"
                autoFocus={index === 0}
                selectTextOnFocus
              />
            ))}
          </View>

          {/* Verify Button */}
          <CustomButton
            title={isVerifying ? "Verifying..." : "Verify OTP"}
            variant="primary"
            onPress={handleVerifyOTP}
            containerStyle={styles.verifyButton}
            disabled={isVerifying || otp.join("").length !== 6}
            loading={isVerifying}
          />

          {/* Resend OTP */}
          <View style={styles.resendContainer}>
            <Text style={[styles.resendText, { color: colors.secondaryText }]}>
              Didn't receive the code?{" "}
            </Text>
            <TouchableOpacity
              onPress={handleResendOTP}
              disabled={!canResend}
              style={styles.resendButton}
            >
              <Text
                style={[
                  styles.resendButtonText,
                  {
                    color: canResend ? colors.primary : colors.secondaryText,
                  },
                ]}
              >
                {canResend ? "Resend" : `Resend in ${resendTimer}s`}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Back to Login */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/onboarding/login")}
          >
            <Text style={[styles.backButtonText, { color: colors.darkText }]}>
              Back to Login
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
      {/* OTP Error Modal */}
      <VerificationModal
        isVisible={errorModal.visible}
        onClose={() => {
          setErrorModal((prev) => ({ ...prev, visible: false }));
          // Ensure any residual OTP error state is cleared
          dispatch(clearOtpError());
        }}
        title={errorModal.title}
        message={errorModal.message}
        instruction=""
        primaryText="OK"
      />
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
    paddingTop: heightToDp(6), // ~48px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    alignItems: "center",
    marginBottom: heightToDp(6), // ~48px
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
    marginBottom: heightToDp(1), // 8px
  },
  subHeaderText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
    marginBottom: heightToDp(0.5), // 4px
  },
  phoneText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
  },
  otpContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: heightToDp(4), // ~32px
    paddingHorizontal: widthToDp(2), // 8px
  },
  otpInput: {
    width: widthToDp(12), // 45px
    height: widthToDp(12), // 45px
    borderWidth: 2,
    borderRadius: 8,
    fontSize: widthToDp(5.33), // 20px
    fontWeight: "600",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  verifyButton: {
    marginBottom: heightToDp(3), // ~24px
  },
  resendContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: heightToDp(4), // ~32px
  },
  resendText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "400",
    fontFamily: "Poppins",
    // lineHeight: 22,
  },
  resendButton: {
    paddingHorizontal: widthToDp(1), // 4px
  },
  resendButtonText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "600",
    fontFamily: "Poppins",
    // lineHeight: 22,
  },
  backButton: {
    alignSelf: "center",
    paddingVertical: heightToDp(1), // 8px
    paddingHorizontal: widthToDp(4), // 16px
  },
  backButtonText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textDecorationLine: "underline",
  },
});
