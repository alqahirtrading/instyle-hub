import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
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
import CustomPhoneInput from "../../components/ui/CustomPhoneInput";
// import CustomTextInput from "../../components/ui/CustomTextInput"; // email login disabled
import Divider from "../../components/ui/Divider";
import VerificationModal from "../../components/VerificationModal";
import { Colors } from "../../constants/Colors";
import { heightToDp, widthToDp } from "../../constants/Responsive";
import { useColorScheme } from "../../hooks/useColorScheme";
import { useUserProfile } from "../../hooks/useUserProfile";
import {
  appleSignIn,
  biometricLoginAction,
  checkBiometricStatusAction,
  checkEmailExists,
  checkPhoneExists,
  googleSignIn,
  login,
  sendPhoneOTP,
  signup,
  signupWithPhone,
} from "../../src/actions/authActions";
import { OneSignalSetup } from "../../src/services/oneSignalSetup";
import {
  clearError,
  clearOtpError,
  clearVerification,
  enterGuestMode,
  setPhoneNumber,
} from "../../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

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

export default function LoginScreen() {
  const BIOMETRIC_FEATURE = process.env.EXPO_PUBLIC_ENABLE_BIOMETRIC === "true";
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams();

  // Use the new user profile hook
  const {
    user,
    userProfile,
    loading,
    error,
    isAuthenticated,
    needsProfile,
    hasProfile,
    fetchProfile,
  } = useUserProfile();

  const {
    needsVerification,
    verificationMessage,
    isInSignupProcess,
    phoneNumber,
    otpSent,
    otpLoading,
    otpError,
  } = useAppSelector((state) => state.auth);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSignup, setIsSignup] = useState(
    params.mode === "signup" ||
      (Array.isArray(params.mode) && params.mode[0] === "signup"),
  );
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [errorModal, setErrorModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    title: "",
    message: "",
  });

  // Phone authentication state
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("phone");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (
      params.mode === "signup" ||
      (Array.isArray(params.mode) && params.mode[0] === "signup")
    ) {
      setIsSignup(true);
    }
  }, [params.mode]);

  // Clear loading state when login screen loads
  useEffect(() => {
    console.log("Login screen mounted, clearing any stuck states...");
    dispatch(clearError());
    dispatch(clearOtpError());
    // Note: We don't clear loading/profileLoading here as they're managed by useUserProfile
    // The button should only use otpLoading, not the general loading state
  }, [dispatch]);
  const [passwordStrength, setPasswordStrength] = useState(
    validatePasswordStrength("")
  );

  // Biometric authentication state
  const { biometricEnabled, biometricLoading, biometricError } = useAppSelector(
    (state) => state.auth
  );
  const [showBiometricSetup, setShowBiometricSetup] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  // Note: All navigation/session checks are handled in app/index.tsx

  // Check biometric status on mount - only once
  useEffect(() => {
    if (!BIOMETRIC_FEATURE) return;
    console.log("Checking biometric status on mount...");
    dispatch(checkBiometricStatusAction());
  }, []); // Empty dependency array to run only once on mount

  // Check biometric availability on mount
  useEffect(() => {
    if (!BIOMETRIC_FEATURE) return;
    const checkBiometricAvailability = async () => {
      try {
        const { isBiometricAvailable: checkAvailability } = await import(
          "../../src/services/biometricAuth"
        );
        const available = await checkAvailability();
        setIsBiometricAvailable(available);
        console.log("Biometric available:", available);
      } catch (error) {
        console.log("Error checking biometric availability:", error);
        setIsBiometricAvailable(false);
      }
    };

    checkBiometricAvailability();
  }, []);

  // Update password strength when password changes
  useEffect(() => {
    if (isSignup) {
      setPasswordStrength(validatePasswordStrength(password));
    }
  }, [password, isSignup]);

  // Check for OAuth callback tokens in URL parameters
  useEffect(() => {
    const checkOAuthCallback = () => {
      const access_token = params.access_token as string;
      const refresh_token = params.refresh_token as string;

      if (access_token && refresh_token) {
        console.log(
          "OAuth callback detected in login screen, redirecting to callback..."
        );
        console.log("Access token:", access_token.substring(0, 20) + "...");
        console.log("Refresh token:", refresh_token.substring(0, 20) + "...");

        // Navigate to callback screen with the tokens
        router.push({
          pathname: "/auth/callback",
          params: {
            access_token,
            refresh_token,
          },
        });
      }
    };

    checkOAuthCallback();
  }, [params]);

  // REMOVED: Navigation logic moved to index.tsx to prevent conflicts
  // The splash screen (index.tsx) will handle all navigation based on auth state
  // This screen only handles login UI and manual actions (like "Browse as guest")

  // Show biometric setup when user is not authenticated and biometric is not enabled
  useEffect(() => {
    if (!BIOMETRIC_FEATURE) return;
    console.log("Biometric setup check:", {
      isAuthenticated,
      hasUser: !!user,
      biometricEnabled,
      biometricLoading,
      showBiometricSetup,
    });

    // Show biometric setup if user is not authenticated, biometric is available, and biometric is not enabled
    if (
      !isAuthenticated &&
      isBiometricAvailable &&
      !biometricEnabled &&
      !biometricLoading &&
      !showBiometricSetup
    ) {
      console.log("Showing biometric setup option...");
      setShowBiometricSetup(true);
    }

    // Hide biometric setup after successful authentication
    if (isAuthenticated && showBiometricSetup) {
      console.log("Hiding biometric setup after successful login...");
      setShowBiometricSetup(false);
    }
  }, [
    isAuthenticated,
    user,
    biometricEnabled,
    biometricLoading,
    showBiometricSetup,
    isBiometricAvailable,
  ]);

  // Register device with OneSignal after successful login
  useEffect(() => {
    if (isAuthenticated && user?.id && userProfile) {
      try {
        console.log("[OneSignal] Attempting to register device after login");
        OneSignalSetup.subscribeAndSync(user.id).catch((err) => {
          console.log("[OneSignal] Registration error (non-blocking):", err);
        });
      } catch (err) {
        console.log("[OneSignal] Registration error (non-blocking):", err);
      }
    }
  }, [isAuthenticated, user?.id, userProfile]);

  // Show error messages
  useEffect(() => {
    if (error) {
      console.log("Error received:", error);

      // Don't show error for OAuth flow initiation
      if (error.includes("OAuth flow initiated")) {
        console.log("OAuth flow initiated, not showing error");
        dispatch(clearError());
        return;
      }

      // Email verification no longer required — suppress and clear these errors
      const lower = error.toLowerCase();
      if (
        lower.includes("verify your email") ||
        lower.includes("email not verified") ||
        lower.includes("please verify your email")
      ) {
        console.log("Suppressing email verification error");
        dispatch(clearError());
        return;
      }

      // Suppress "User not authenticated" errors (common on login screen)
      if (
        lower.includes("user not authenticated") ||
        lower.includes("not authenticated")
      ) {
        console.log("Suppressing user not authenticated error");
        dispatch(clearError());
        return;
      }

      // Check if the error is about account already existing (email or phone)
      const errorMessage = error.toLowerCase();
      if (
        errorMessage.includes("already exists") ||
        errorMessage.includes("already registered") ||
        errorMessage.includes("already in use") ||
        errorMessage.includes("duplicate") ||
        errorMessage.includes("conflict") ||
        errorMessage.includes("user already registered") ||
        errorMessage.includes("email already exists") ||
        errorMessage.includes("user with this email already exists") ||
        errorMessage.includes("email is already registered") ||
        errorMessage.includes("phone number is already registered")
      ) {
        Alert.alert(
          "Account Already Registered",
          "This email or phone number is already registered. Please try logging in instead.",
          [
            {
              text: "Switch to Login",
              onPress: () => {
                setIsSignup(false);
                setEmail("");
                setPassword("");
                setConfirmPassword("");
                setPhone("");
                // Clear the error after switching to login
                dispatch(clearError());
              },
            },
            {
              text: "OK",
              style: "cancel",
              onPress: () => {
                // Clear the error when user dismisses the alert
                dispatch(clearError());
              },
            },
          ]
        );
      } else {
        console.log("error", error);
        Alert.alert("Error", error, [
          {
            text: "OK",
            onPress: () => {
              // Clear the error when user dismisses the alert
              dispatch(clearError());
            },
          },
        ]);
      }
    }
  }, [error, dispatch]);

  // Email verification disabled
  // useEffect(() => {
  //   console.log("Verification check:", {
  //     needsVerification,
  //     verificationMessage,
  //     error,
  //   });
  // }, [needsVerification, verificationMessage, error]);

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    if (isSignup) {
      // Check if confirm password is filled
      if (!confirmPassword) {
        Alert.alert("Error", "Please confirm your password");
        return;
      }

      // Check if passwords match
      if (password !== confirmPassword) {
        Alert.alert("Error", "Passwords do not match");
        return;
      }

      // Validate password strength for signup
      if (!passwordStrength.isValid) {
        Alert.alert(
          "Weak Password",
          "Please ensure your password meets all strength requirements:\n\n• At least 6 characters\n• At least one capital letter\n• At least one small letter\n• At least one special character\n• At least 4 numeric characters"
        );
        return;
      }

      // First check if email already exists
      console.log("Checking if email exists before signup:", email);
      const emailCheckResult = await dispatch(checkEmailExists({ email }));

      if (checkEmailExists.fulfilled.match(emailCheckResult)) {
        if (emailCheckResult.payload.exists) {
          Alert.alert(
            "Email Already Registered",
            "This email is already registered. Please try logging in instead.",
            [
              {
                text: "Switch to Login",
                onPress: () => {
                  setIsSignup(false);
                  setEmail("");
                  setPassword("");
                  setConfirmPassword("");
                },
              },
              {
                text: "OK",
                style: "cancel",
              },
            ]
          );
          return;
        }
      } else if (checkEmailExists.rejected.match(emailCheckResult)) {
        Alert.alert(
          "Error",
          "Failed to check if email exists. Please try again."
        );
        return;
      }

      // Attempt signup - the backend will also check for existing accounts
      const result = await dispatch(signup({ email, password }));

      // Show success message if signup was successful
      if (signup.fulfilled.match(result)) {
        // Alert.alert(
        //   "Signup Successful!",
        //   "Your account has been created. Please check your email for the verification link to complete your registration.",
        //   [
        //     {
        //       text: "OK",
        //       onPress: () => {
        //         // Clear the form and switch to login mode
        //         setEmail("");
        //         setPassword("");
        //         setConfirmPassword("");
        //         setIsSignup(false);
        //       },
        //     },
        //   ]
        // );
      }
    } else {
      await dispatch(login({ email, password }));
    }
  };

  const handleSignup = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    // Check if confirm password is filled
    if (!confirmPassword) {
      Alert.alert("Error", "Please confirm your password");
      return;
    }

    // Check if passwords match
    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    // Validate password strength for signup
    if (!passwordStrength.isValid) {
      Alert.alert(
        "Weak Password",
        "Please ensure your password meets all strength requirements:\n\n• At least 6 characters\n• At least one capital letter\n• At least one small letter\n• At least one special character\n• At least 4 numeric characters"
      );
      return;
    }

    // First check if email already exists
    console.log("Checking if email exists before signup:", email);
    const emailCheckResult = await dispatch(checkEmailExists({ email }));

    if (checkEmailExists.fulfilled.match(emailCheckResult)) {
      if (emailCheckResult.payload.exists) {
        Alert.alert(
          "Email Already Registered",
          "This email is already registered. Please try logging in instead.",
          [
            {
              text: "Switch to Login",
              onPress: () => {
                setIsSignup(false);
                setEmail("");
                setPassword("");
                setConfirmPassword("");
              },
            },
            {
              text: "OK",
              style: "cancel",
            },
          ]
        );
        return;
      }
    } else if (checkEmailExists.rejected.match(emailCheckResult)) {
      Alert.alert(
        "Error",
        "Failed to check if email exists. Please try again."
      );
      return;
    }

    // Attempt signup - the backend will also check for existing accounts
    const result = await dispatch(signup({ email, password }));

    // Show success message if signup was successful
    if (signup.fulfilled.match(result)) {
      Alert.alert(
        "Signup Successful!",
        "Your account has been created. Please check your email for the verification link to complete your registration.",
        [
          {
            text: "OK",
            onPress: () => {
              // Clear the form and switch to login mode
              setEmail("");
              setPassword("");
              setConfirmPassword("");
              setIsSignup(false);
            },
          },
        ]
      );
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    // Clear any existing authentication errors before attempting login
    dispatch(clearError());
    await dispatch(login({ email, password }));
  };

  const handleGoogleLogin = async () => {
    try {
      console.log("Starting Google OAuth flow...");
      const result = await dispatch(googleSignIn());
      console.log("Google sign-in result:", result);

      // Check if tokens are returned (iOS Safari View Controller flow)
      if (
        googleSignIn.fulfilled.match(result) &&
        result.payload.access_token &&
        result.payload.refresh_token
      ) {
        console.log(
          "Tokens received from OAuth flow, navigating to callback..."
        );
        // Navigate to callback with tokens as route params
        router.push({
          pathname: "/auth/callback",
          params: {
            access_token: result.payload.access_token,
            refresh_token: result.payload.refresh_token,
          },
        });
        return;
      }

      // If OAuth flow was initiated (Android or fallback), show loading state
      if (googleSignIn.fulfilled.match(result) && !result.payload.user) {
        console.log("OAuth flow initiated, waiting for callback...");
        // The loading state will be handled by the button's loading prop
      }
    } catch (error) {
      console.log("Google login error:", error);
    }
  };

  const handleAppleLogin = async () => {
    try {
      console.log("Starting Apple OAuth flow...");
      const result = await dispatch(appleSignIn());
      console.log("Apple sign-in result:", result);

      // Check if tokens are returned (iOS Safari View Controller flow)
      if (
        appleSignIn.fulfilled.match(result) &&
        result.payload.access_token &&
        result.payload.refresh_token
      ) {
        console.log(
          "Tokens received from OAuth flow, navigating to callback..."
        );
        // Navigate to callback with tokens as route params
        router.push({
          pathname: "/auth/callback",
          params: {
            access_token: result.payload.access_token,
            refresh_token: result.payload.refresh_token,
          },
        });
        return;
      }

      // If OAuth flow was initiated (Android or fallback), show loading state
      if (appleSignIn.fulfilled.match(result) && !result.payload.user) {
        console.log("OAuth flow initiated, waiting for callback...");
        // The loading state will be handled by the button's loading prop
      }
    } catch (error) {
      console.log("Apple login error:", error);
    }
  };

  const handleForgotPassword = () => {
    // Handle forgot password logic here
    console.log("Forgot password pressed");
    router.push("/onboarding/forgotPassword");
  };

  const toggleAuthMode = () => {
    setIsSignup(!isSignup);
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setPasswordStrength(validatePasswordStrength(""));
  };

  const handleBrowseAsGuest = () => {
    dispatch(enterGuestMode());
    router.replace("/(tabs)");
  };

  // Biometric authentication functions
  const handleBiometricLogin = async () => {
    try {
      console.log("Starting biometric authentication...");
      await dispatch(biometricLoginAction());
    } catch (error) {
      console.log("Biometric login error:", error);
    }
  };

  const handleSetupBiometric = async () => {
    // Show alert asking user to login with email/password first
    Alert.alert(
      "Enable Fingerprint",
      "Please login with your email and password first to enable fingerprint login.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Login to Enable",
          onPress: () => {
            // Show login form if not already visible
            if (isSignup) {
              setIsSignup(false);
            }
            // Focus on email field
            setEmail("");
            setPassword("");
          },
        },
      ]
    );
  };

  const handleCloseVerificationModal = () => {
    setShowVerificationModal(false);
    // Clear the verification state
    dispatch(clearVerification());
  };

  // Show OTP errors in modal
  useEffect(() => {
    if (otpError) {
      const lower = otpError.toLowerCase();
      const isAlreadyRegistered =
        lower.includes("already exists") ||
        lower.includes("already registered") ||
        lower.includes("phone number is already registered");

      if (isAlreadyRegistered) {
        Alert.alert(
          "Phone Already Registered",
          "This phone number is already registered. Please try logging in instead.",
          [
            {
              text: "Switch to Login",
              onPress: () => {
                setIsSignup(false);
                setPhone("");
                dispatch(clearOtpError());
              },
            },
            {
              text: "OK",
              style: "cancel",
              onPress: () => dispatch(clearOtpError()),
            },
          ]
        );
      } else {
        setErrorModal({
          visible: true,
          title: "Error",
          message: otpError || "Something went wrong, please try again later.",
        });
        dispatch(clearOtpError());
      }
    }
  }, [otpError]);

  // Phone authentication handlers
  const showError = (title: string, message: string) => {
    setErrorModal({ visible: true, title, message });
  };

  const handlePhoneAuth = async () => {
    if (!phone) {
      showError(
        "Phone Number Required",
        "Please enter your phone number to continue."
      );
      return;
    }

    // Validate phone number format - check if it's a valid phone number with country code
    // The phone number should be in E.164 format (e.g., +971501234567)
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone)) {
      showError(
        "Invalid Phone Number",
        "Please enter a valid phone number with country code."
      );
      return;
    }

    // Validate minimum 5 digits (excluding country code)
    const digitsOnly = phone.replace(/^\+\d{1,3}/, ""); // Remove country code
    if (digitsOnly.length < 5) {
      showError(
        "Invalid Phone Number",
        "Phone number must have at least 5 digits."
      );
      return;
    }

    dispatch(clearOtpError());
    dispatch(setPhoneNumber(phone));

    if (isSignup) {
      // Check if phone already exists before signup
      const phoneCheckResult = await dispatch(checkPhoneExists({ phone }));

      if (checkPhoneExists.fulfilled.match(phoneCheckResult)) {
        if (phoneCheckResult.payload.exists) {
          Alert.alert(
            "Phone Already Registered",
            "This phone number is already registered. Please try logging in instead.",
            [
              {
                text: "Switch to Login",
                onPress: () => {
                  setIsSignup(false);
                  setPhone("");
                  dispatch(clearError());
                },
              },
              {
                text: "OK",
                style: "cancel",
                onPress: () => dispatch(clearError()),
              },
            ]
          );
          return;
        }
      } else if (checkPhoneExists.rejected.match(phoneCheckResult)) {
        showError(
          "Error",
          "Failed to check if phone number exists. Please try again."
        );
        return;
      }

      // Signup with phone
      const result = await dispatch(signupWithPhone({ phone }));
      if (signupWithPhone.fulfilled.match(result)) {
        // Navigate to OTP verification screen
        router.replace("/onboarding/verifyOTP");
      }
    } else {
      // Login with phone
      const result = await dispatch(sendPhoneOTP({ phone }));
      if (sendPhoneOTP.fulfilled.match(result)) {
        // Navigate to OTP verification screen
        router.replace("/onboarding/verifyOTP");
      }
    }
  };

  const handleAuthMethodChange = (index: number) => {
    const method = index === 0 ? "email" : "phone";
    setAuthMethod(method);

    // Clear form data when switching methods
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setPhone("");
    dispatch(clearError());
    dispatch(clearOtpError());
  };

  // Render password strength indicator
  const renderPasswordStrength = () => {
    if (!isSignup || !password) return null;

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
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.headerText, { color: colors.darkText }]}>
              {isSignup ? "Sign Up" : "Login"}
            </Text>
          </View>

          {/* Authentication Method Selector */}
          {/* <SegmentedControl
            segments={["Email", "Phone"]}
            selectedIndex={authMethod === "email" ? 0 : 1}
            onSegmentPress={handleAuthMethodChange}
            containerStyle={styles.segmentedControl}
          /> */}

          {/* Input Fields */}
          <View style={styles.inputContainer}>
            {/* Phone Input Only */}
            <CustomPhoneInput
              label="Phone Number"
              value={phone}
              onChangePhoneNumber={(formattedPhone) => {
                // This will be called with the full phone number including country code (e.g., "+971501234567")
                setPhone(formattedPhone);
              }}
              placeholder="Enter your phone number"
              error={undefined}
            />
          </View>

          <View
            style={{
              flexDirection: "row",
              width: widthToDp(90),
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {/* Auth Button */}
            <View
              style={{
                width: isSignup ? widthToDp(90) : widthToDp(70),
              }}
            >
              <CustomButton
                title={
                  otpLoading
                    ? "Loading..."
                    : isSignup
                    ? "Send Signup OTP"
                    : "Send Login OTP"
                }
                variant="primary"
                onPress={handlePhoneAuth}
                containerStyle={styles.authButton}
                disabled={otpLoading}
                loading={otpLoading}
              />
            </View>

            {BIOMETRIC_FEATURE && !isSignup && isBiometricAvailable && (
              <View
                style={{
                  width: widthToDp(10),
                  marginLeft: widthToDp(5),
                }}
              >
                {/* Biometric Fingerprint Button */}
                <View style={styles.biometricButtonContainer}>
                  <TouchableOpacity
                    style={[
                      styles.biometricButton,
                      { borderColor: colors.borderColor },
                    ]}
                    onPress={
                      biometricEnabled
                        ? handleBiometricLogin
                        : handleSetupBiometric
                    }
                    disabled={biometricLoading}
                  >
                    {biometricLoading ? (
                      <Text
                        style={[
                          styles.biometricIcon,
                          { color: colors.primary },
                        ]}
                      >
                        ...
                      </Text>
                    ) : (
                      <Image
                        source={imagePath.fingerprintIcon}
                        style={[
                          styles.biometricIcon,
                          { tintColor: colors.primary },
                        ]}
                        contentFit="contain"
                      />
                    )}
                  </TouchableOpacity>
                  {/* <Text
                    style={[
                      styles.biometricButtonLabel,
                      { color: colors.secondaryText },
                    ]}
                  >
                    {biometricEnabled
                      ? "Use Fingerprint"
                      : "Enable Fingerprint"}
                  </Text> */}
                </View>
              </View>
            )}
          </View>

          {/* Debug: Force show biometric setup for testing */}
          {/* {isAuthenticated && user && !biometricEnabled && (
            <TouchableOpacity
              onPress={() => setShowBiometricSetup(true)}
              style={styles.debugButton}
            >
              <Text style={[styles.debugText, { color: colors.primary }]}>
                🔧 Show Biometric Setup (Debug)
              </Text>
            </TouchableOpacity>
          )} */}

          {/* Toggle Auth Mode */}
          <TouchableOpacity
            style={styles.toggleAuthContainer}
            onPress={toggleAuthMode}
          >
            <Text style={[styles.toggleAuthText, { color: colors.darkText }]}>
              {isSignup
                ? "Already have an account? Login"
                : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>

          {/* Quick Signup Option */}
          {/* {!isSignup && (
            <TouchableOpacity
              style={styles.quickSignupContainer}
              onPress={() => router.push("/onboarding/QuickSignup")}
            >
              <Text style={[styles.quickSignupText, { color: colors.primary }]}>
                Quick Signup for Merchants
              </Text>
            </TouchableOpacity>
          )} */}

          {/* Divider */}
          <Divider text="Or" />

          {/* Social Login Buttons */}
          <View style={styles.socialButtonsContainer}>
            {/* Google Login */}
            <CustomButton
              title="Continue with Google"
              variant="social"
              onPress={handleGoogleLogin}
              loading={false}
              leftIcon={
                <Image
                  source={imagePath.googleIcon}
                  style={styles.googleIcon}
                />
              }
              containerStyle={styles.socialButton}
            />

            {/* Apple Login */}
            {Platform.OS === "ios" && (
              <CustomButton
                title="Continue with Apple"
                variant="social"
                onPress={handleAppleLogin}
                leftIcon={
                  <Image
                    source={imagePath.appleIcon}
                    style={styles.appleIcon}
                  />
                }
                containerStyle={styles.socialButton}
              />
            )}
          </View>

          {/* Browse as guest */}
          {!isSignup && (
            <TouchableOpacity
              style={styles.toggleAuthContainer}
              onPress={handleBrowseAsGuest}
            >
              <Text style={[styles.toggleAuthText, { color: colors.darkText }]}>
                Browse as guest
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Error Modal */}
      <VerificationModal
        isVisible={errorModal.visible}
        onClose={() => setErrorModal({ ...errorModal, visible: false })}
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
    paddingTop: heightToDp(3), // ~24px
    paddingBottom: heightToDp(4), // ~32px
  },
  header: {
    marginBottom: heightToDp(3), // ~24px
  },
  segmentedControl: {
    marginBottom: heightToDp(2), // ~16px
  },
  headerText: {
    fontSize: widthToDp(6.4), // 24px
    fontWeight: "700",
    fontFamily: "Poppins",
    // lineHeight: 36,
  },
  inputContainer: {
    marginBottom: heightToDp(2.5), // ~20px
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
  forgotPasswordContainer: {
    alignSelf: "flex-end",
    marginTop: heightToDp(1), // 8px
  },
  forgotPasswordText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
    textAlign: "center",
  },
  authButton: {
    marginBottom: heightToDp(2), // 16px
  },
  toggleAuthContainer: {
    alignSelf: "center",
    marginTop: heightToDp(1.5), // 12px
  },
  toggleAuthText: {
    fontSize: widthToDp(4.27), // 16px
    fontWeight: "500",
    fontFamily: "Poppins",
    // lineHeight: 24,
  },
  quickSignupContainer: {
    alignSelf: "center",
    marginTop: heightToDp(1), // 8px
  },
  quickSignupText: {
    fontSize: widthToDp(4), // 15px
    fontWeight: "500",
    fontFamily: "Poppins",
    //  lineHeight: 22,
    textDecorationLine: "underline",
  },
  socialButtonsContainer: {
    marginBottom: heightToDp(4), // 32px
  },
  socialButton: {
    marginBottom: heightToDp(1.5), // 12px
  },
  googleIcon: {
    width: widthToDp(4.89), // 18.33px
    height: widthToDp(4.89), // 18.33px
    borderRadius: 2,
    resizeMode: "contain",
  },
  appleIcon: {
    width: widthToDp(4.76), // 17.87px
    height: widthToDp(5.87), // 22px
    borderRadius: 2,
    resizeMode: "contain",
  },
  biometricSetupContainer: {
    marginTop: heightToDp(2), // 16px
    padding: widthToDp(4), // 16px
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    borderRadius: 8,
    alignItems: "center",
  },
  biometricSetupText: {
    fontSize: widthToDp(3.73), // 14px
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(1), // 8px
  },
  biometricSetupButton: {
    marginTop: heightToDp(1), // 8px
  },
  debugButton: {
    marginTop: heightToDp(1),
    padding: widthToDp(2),
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    borderRadius: 8,
    alignItems: "center",
  },
  debugText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  biometricButtonContainer: {
    alignItems: "center",
    // marginTop: heightToDp(2),
    marginBottom: heightToDp(1),
  },
  biometricButton: {
    width: widthToDp(10),
    height: widthToDp(10),
    borderRadius: widthToDp(8),
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.02)",
  },
  biometricIcon: {
    width: widthToDp(5),
    height: widthToDp(5),
    fontSize: widthToDp(8),
    textAlign: "center",
  },
  biometricButtonLabel: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginTop: heightToDp(0.5),
    textAlign: "center",
  },
});
