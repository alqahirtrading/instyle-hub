import { imagePath } from "@/assets/images/imagepath";
import { Colors } from "@/constants/Colors";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { fetchUserProfile } from "../src/actions/authActions";
// import { fcmNotificationService } from "../src/services/fcmNotificationService";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

const FIRST_TIME_KEY = "isFirstTime";
const SPLASH_DURATION = 2000; // 2 seconds
const MAX_WAIT_TIME = 5000; // 5 seconds maximum wait time

export default function SplashScreen() {
  const dispatch = useAppDispatch();
  const {
    isAuthenticated,
    user,
    loading,
    needsProfile,
    userProfile,
    needsVerification,
  } = useAppSelector((state) => state.auth);
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [hasFetchedProfile, setHasFetchedProfile] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [hasStoredFCMToken, setHasStoredFCMToken] = useState(false);
  const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Cleanup function to clear timeouts
  const clearNavigationTimeout = () => {
    if (navigationTimeoutRef.current) {
      clearTimeout(navigationTimeoutRef.current);
      navigationTimeoutRef.current = null;
    }
  };

  // Navigation helper function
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
      // Check if we're already on a valid screen
      const canGoBack = router.canGoBack();

      // If we can go back, we're already on a valid screen
      if (canGoBack) {
        setHasNavigated(true);
        clearNavigationTimeout();
        return;
      }

      setHasNavigated(true);
      clearNavigationTimeout();
      router.replace(route);
    }
  };

  // Store FCM token when user is logged in
  const storeFCMToken = async () => {
    if (user?.id && !hasStoredFCMToken) {
      try {
        console.log("Storing FCM token for user:", user.id);

        // Get FCM token
        // const token = await fcmNotificationService.getFCMToken();

        // if (token) {
        //   // Save token to database
        //   await fcmNotificationService.saveDeviceToken(user.id, token);
        //   console.log("FCM token stored successfully for user:", user.id);
        //   setHasStoredFCMToken(true);
        // } else {
        //   console.log("No FCM token available");
        // }
      } catch (error) {
        console.error("Error storing FCM token:", error);
      }
    }
  };

  useEffect(() => {
    const checkAuthAndNavigate = async () => {
      try {
        // Check if this is the first time the app is being opened
        const isFirstTime = await AsyncStorage.getItem(FIRST_TIME_KEY);
        setHasCheckedAuth(true);
      } catch (error) {
        console.error("Error checking auth status:", error);
        // Fallback - navigate to login
        navigationTimeoutRef.current = setTimeout(() => {
          navigateTo("/onboarding/login");
        }, SPLASH_DURATION);
      }
    };

    checkAuthAndNavigate();

    // Safety timeout to prevent getting stuck
    const safetyTimeout = setTimeout(() => {
      if (!hasNavigated) {
        console.warn("Splash screen timeout - navigating to login");
        navigateTo("/onboarding/login");
      }
    }, MAX_WAIT_TIME);

    // Cleanup function
    return () => {
      clearNavigationTimeout();
      clearTimeout(safetyTimeout);
    };
  }, [dispatch]);

  // Fetch user profile after authentication is complete
  useEffect(() => {
    const fetchProfileIfNeeded = async () => {
      if (
        hasCheckedAuth &&
        !loading &&
        isAuthenticated &&
        user &&
        !hasFetchedProfile
      ) {
        try {
          console.log("Fetching user profile...");
          await dispatch(fetchUserProfile());
          setHasFetchedProfile(true);
        } catch (error) {
          console.error("Error fetching user profile:", error);
          // If profile fetch fails, still mark as fetched to continue navigation
          setHasFetchedProfile(true);
        }
      }
    };

    fetchProfileIfNeeded();
  }, [
    hasCheckedAuth,
    loading,
    isAuthenticated,
    user,
    hasFetchedProfile,
    dispatch,
  ]);

  // Store FCM token when user is authenticated and profile is fetched
  useEffect(() => {
    if (isAuthenticated && user && hasFetchedProfile && !hasStoredFCMToken) {
      storeFCMToken();
    }
  }, [isAuthenticated, user, hasFetchedProfile, hasStoredFCMToken]);

  // Handle navigation after auth check and profile fetch are complete
  useEffect(() => {
    if (hasCheckedAuth && !loading && hasFetchedProfile && !hasNavigated) {
      navigationTimeoutRef.current = setTimeout(() => {
        if (needsVerification && user) {
          // User needs to verify email - navigate to login to show verification modal
          navigateTo("/onboarding/login");
        } else if (isAuthenticated && user) {
          // User is logged in - check if they need to complete profile
          if (needsProfile) {
            // User needs to complete profile - navigate to UserType first
            navigateTo("/onboarding/UserType");
          } else if (userProfile) {
            // User has complete profile - navigate based on user type
            if (userProfile.user_type === "merchant") {
              // Merchants go to Dashboard screen
              navigateTo("/(tabs)/dashboard");
            } else {
              // Customers go to main app (index)
              navigateTo("/(tabs)");
            }
          }
          // If user is authenticated but no profile, don't navigate
          // Let the individual screens handle their own navigation
        } else {
          // User is not logged in - navigate to login
          navigateTo("/onboarding/login");
        }
      }, SPLASH_DURATION);
    }

    // Cleanup function
    return () => {
      clearNavigationTimeout();
    };
  }, [
    hasCheckedAuth,
    loading,
    hasFetchedProfile,
    isAuthenticated,
    user,
    needsProfile,
    userProfile,
    needsVerification,
  ]);

  return (
    <View style={styles.container}>
      <Image source={imagePath.logo} style={styles.logo} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.light.primary,
  },
  logo: {
    width: widthToDp(50),
    height: heightToDp(50),
    resizeMode: "contain",
  },
});
