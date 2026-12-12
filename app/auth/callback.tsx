import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Colors } from "../../constants/Colors";
import supabase from "../../constants/supabase";
import { useColorScheme } from "../../hooks/useColorScheme";
import {
  fetchUserProfile,
  processOAuthCallbackAction,
} from "../../src/actions/authActions";
import { clearError } from "../../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../../src/store/hooks";

export default function AuthCallback() {
  const dispatch = useAppDispatch();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const params = useLocalSearchParams();
  const [debugInfo, setDebugInfo] = useState("Starting...");
  const [isProcessing, setIsProcessing] = useState(true);
  const [hasProcessed, setHasProcessed] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [hasFetchedProfile, setHasFetchedProfile] = useState(false);

  // Get auth state from Redux
  const {
    isAuthenticated,
    user,
    loading,
    needsProfile,
    userProfile,
    needsVerification,
    isInSignupProcess,
  } = useAppSelector((state) => state.auth);

  // Navigation helper function (from index.tsx)
  const navigateTo = (
    route:
      | "/(tabs)"
      | "/(tabs)/dashboard"
      | "/onboarding/getStarted"
      | "/onboarding/login"
      | "/onboarding/CreateUser"
      | "/onboarding/UserType"
  ) => {
    if (!hasNavigated) {
      setHasNavigated(true);
      setIsProcessing(false);
      router.replace(route);
    }
  };

  const handleAuthCallback = async (url?: string) => {
    // Prevent multiple processing
    if (hasProcessed) {
      console.log("Callback already processed, skipping...");
      return;
    }

    try {
      setHasProcessed(true);
      setIsProcessing(true);
      setDebugInfo("Processing Google OAuth...");
      console.log("Auth callback started");
      console.log("All params:", params);
      console.log("Params keys:", Object.keys(params));

      // Clear any existing loading state first
      dispatch(clearError());

      // Use provided URL or get from Linking API
      const initialUrl = url || (await Linking.getInitialURL());
      console.log("URL to process:", initialUrl);

      // Check for OAuth tokens from Google login
      const access_token = params.access_token as string;
      const refresh_token = params.refresh_token as string;

      console.log("OAuth token check from params:", {
        access_token: !!access_token,
        refresh_token: !!refresh_token,
      });

      // Log the actual tokens for debugging (truncated for security)
      if (access_token) {
        console.log(
          "Access token received:",
          access_token.substring(0, 20) + "..."
        );
      }
      if (refresh_token) {
        console.log(
          "Refresh token received:",
          refresh_token.substring(0, 20) + "..."
        );
      }

      // Handle Google OAuth login flow
      if (access_token && refresh_token) {
        setDebugInfo("Found OAuth tokens, processing...");
        console.log("Found access_token and refresh_token for OAuth flow");
        console.log("Access token length:", access_token.length);
        console.log("Refresh token length:", refresh_token.length);

        try {
          // First, set the session with the tokens
          console.log("Setting session with OAuth tokens...");
          const { data: sessionData, error: sessionError } =
            await supabase.auth.setSession({
              access_token,
              refresh_token,
            });

          if (sessionError) {
            console.log("Session error:", sessionError);
            throw new Error(`Failed to set session: ${sessionError.message}`);
          }

          console.log("Session set successfully:", !!sessionData.session);

          // Process the OAuth callback using Redux action
          console.log("Dispatching processOAuthCallbackAction...");

          // Add timeout to prevent infinite processing
          const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error("OAuth callback timeout")), 5000);
          });

          const result = await Promise.race([
            dispatch(processOAuthCallbackAction()),
            timeoutPromise,
          ]);

          console.log("OAuth callback processed:", result);

          if (processOAuthCallbackAction.fulfilled.match(result)) {
            // Check if user account exists
            const userExists =
              result.payload.user && !result.payload.needsProfile;

            console.log("Account check result:", {
              hasUser: !!result.payload.user,
              needsProfile: result.payload.needsProfile,
              userExists: userExists,
            });

            if (userExists) {
              setDebugInfo("Account exists - fetching profile...");
              console.log("User account exists, fetching profile...");

              // Fetch user profile to determine navigation
              try {
                console.log("Fetching user profile...");
                await dispatch(fetchUserProfile());
                setHasFetchedProfile(true);
              } catch (error) {
                console.error("Error fetching user profile:", error);
                setHasFetchedProfile(true); // Continue navigation even if profile fetch fails
              }
            } else {
              setDebugInfo(
                "Account doesn't exist - redirecting to registration"
              );
              console.log(
                "User account doesn't exist, redirecting to registration flow"
              );
              navigateTo("/onboarding/UserType");
            }
          } else {
            setDebugInfo("OAuth processing failed");
            console.log("OAuth callback processing failed:", result);
            router.replace("/onboarding/login");
          }
          setIsProcessing(false);
        } catch (oauthError) {
          console.error("OAuth callback processing error:", oauthError);
          setDebugInfo("OAuth processing failed");

          // Clear loading state on error
          dispatch(clearError());

          router.push("/onboarding/login");
          setIsProcessing(false);
        }
      } else {
        setDebugInfo("No OAuth tokens found, redirecting to login");
        console.log("No OAuth tokens found, redirecting to login");
        router.replace("/onboarding/login");
        setIsProcessing(false);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      setDebugInfo(`Error: ${errorMessage}`);
      console.error("Auth callback error:", error);
      // If there's an error, navigate back to login
      router.push("/onboarding/login");
      setIsProcessing(false);
    }
  };

  // Handle navigation after OAuth processing and profile fetch are complete
  useEffect(() => {
    if (hasProcessed && !loading && hasFetchedProfile && !hasNavigated) {
      console.log("Navigation logic triggered:", {
        isAuthenticated,
        needsVerification,
        needsProfile,
        userProfile: !!userProfile,
        userType: userProfile?.user_type,
      });

      if (needsVerification && user) {
        // User needs to verify email - navigate to login to show verification modal
        setDebugInfo("Email verification required");
        navigateTo("/onboarding/login");
      } else if (isAuthenticated && user) {
        // User is logged in - check if they need to complete profile
        if (needsProfile) {
          // User needs to complete profile - check if they're in signup process
          if (isInSignupProcess) {
            // User is in signup process, navigate to UserType
            setDebugInfo("Profile setup required (signup process)");
            navigateTo("/onboarding/UserType");
          } else {
            // User is not in signup process, navigate to login
            setDebugInfo("Profile setup required (not in signup)");
            navigateTo("/onboarding/login");
          }
        } else if (userProfile) {
          // User has complete profile - navigate based on user type
          if (userProfile.user_type === "merchant") {
            // Merchants go to Dashboard screen
            setDebugInfo("Navigating to merchant dashboard");
            navigateTo("/(tabs)/dashboard");
          } else {
            // Customers go to main app (index)
            setDebugInfo("Navigating to customer app");
            navigateTo("/(tabs)");
          }
        } else {
          // If user is authenticated but no profile, check signup process
          if (isInSignupProcess) {
            // User is in signup process, navigate to UserType
            setDebugInfo("Profile setup required (signup process)");
            navigateTo("/onboarding/UserType");
          } else {
            // User is not in signup process, navigate to login
            setDebugInfo("Profile setup required (not in signup)");
            navigateTo("/onboarding/login");
          }
        }
      } else {
        // User is not logged in - navigate to login
        setDebugInfo("Authentication failed");
        navigateTo("/onboarding/login");
      }
    }
  }, [
    hasProcessed,
    loading,
    hasFetchedProfile,
    isAuthenticated,
    user,
    needsProfile,
    userProfile,
    needsVerification,
    hasNavigated,
  ]);

  useEffect(() => {
    // Add a small delay to ensure the app is fully loaded
    const timer = setTimeout(() => {
      handleAuthCallback();
    }, 1000);

    // Add a timeout to prevent getting stuck
    const timeoutTimer = setTimeout(() => {
      if (isProcessing) {
        console.log("Callback timeout, forcing navigation to login");
        setDebugInfo("Timeout - redirecting to login");
        router.push("/onboarding/login");
        setIsProcessing(false);
      }
    }, 10000); // 10 second timeout

    return () => {
      clearTimeout(timer);
      clearTimeout(timeoutTimer);
    };
  }, [params, dispatch, hasProcessed, isProcessing]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: colors.background,
        padding: 20,
      }}
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <Text
        style={{
          marginTop: 16,
          fontSize: 16,
          color: colors.text,
          fontFamily: "Poppins",
          textAlign: "center",
        }}
      >
        {isProcessing ? "Logging in..." : "Redirecting..."}
      </Text>
      <Text
        style={{
          marginTop: 8,
          fontSize: 12,
          color: colors.secondaryText,
          fontFamily: "Poppins",
          textAlign: "center",
          paddingHorizontal: 20,
        }}
      >
        If this screen doesn&apos;t disappear, there might be an issue with
        navigation.
      </Text>
      <Text
        style={{
          marginTop: 16,
          fontSize: 14,
          color: colors.primary,
          fontFamily: "Poppins",
          textAlign: "center",
          paddingHorizontal: 20,
          fontWeight: "600",
        }}
      >
        {/* Debug: {debugInfo} */}
      </Text>
    </View>
  );
}
