import { imagePath } from "@/assets/images/imagepath";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import * as ExpoSplashScreen from "expo-splash-screen";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, StyleSheet, View } from "react-native";
import { fetchUserProfile } from "../src/actions/authActions";
import { fetchActiveLaunchAdWithTimeout } from "../src/actions/launchAdActions";
// import { fcmNotificationService } from "../src/services/fcmNotificationService";
import { cacheMaintenanceService } from "../src/services/cacheMaintenanceService";
import { centerPointService } from "../src/services/centerPointService";
import { notificationConsentService } from "../src/services/notificationConsentService";
import { OneSignalSetup } from "../src/services/oneSignalSetup";
import { pushNotificationService } from "../src/services/pushNotificationService";
import { enterGuestMode } from "../src/slices/authSlice";
import { setActiveLaunchAd } from "../src/slices/launchAdSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { persistor, store } from "../src/store/store";
import { LaunchAdHomeRoute } from "../src/types/launchAds";
import { hasSeenWelcome } from "../src/utils/welcomeStorage";

const SPLASH_DURATION = 2000; // 2 seconds
const MAX_WAIT_TIME = 5000; // 5 seconds for guest / no-session bootstrap
const HARD_ESCAPE_MS = 8000; // Never stay on splash longer than this

ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

export default function SplashScreen() {
  const dispatch = useAppDispatch();
  const {
    isAuthenticated,
    user,
    loading,
    needsProfile,
    userProfile,
    needsVerification,
    isInSignupProcess,
    error,
    isGuest,
  } = useAppSelector((state) => state.auth);
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [hasFetchedProfile, setHasFetchedProfile] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [hasStoredFCMToken, setHasStoredFCMToken] = useState(false);
  const [hasFetchedCenterPoint, setHasFetchedCenterPoint] = useState(false);
  const [hasShownNotificationConsent, setHasShownNotificationConsent] =
    useState(false);
  // const [isOnline, setIsOnline] = useState(true);
  const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const hasNavigatedRef = useRef(false);
  const logoOpacity = useRef(new Animated.Value(0)).current;

  const [isRehydrated, setIsRehydrated] = useState(
    persistor.getState().bootstrapped
  );
  const [welcomeChecked, setWelcomeChecked] = useState(false);
  const [needsWelcome, setNeedsWelcome] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hasSeenWelcome()
      .then((seen) => {
        if (!cancelled) {
          setNeedsWelcome(!seen);
          setWelcomeChecked(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNeedsWelcome(false);
          setWelcomeChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isRehydrated) {
      return;
    }
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) {
        setIsRehydrated(true);
      }
    });
    return unsubscribe;
  }, [isRehydrated]);

  // Guest bootstrap lives in GuestSessionBootstrap (root layout) so cold
  // deep links that skip this splash route still get a guest session.

  // Cleanup function to clear timeouts
  const clearNavigationTimeout = () => {
    if (navigationTimeoutRef.current) {
      clearTimeout(navigationTimeoutRef.current);
      navigationTimeoutRef.current = null;
    }
  };

  // Removed forced logout + navigation on mount to prevent remount loops
  // We'll let the navigation logic below decide where to go based on auth state
  // useEffect(() => {
  //   dispatch(logout());
  //   router.replace("/onboarding/login");
  // }, []);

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
    if (hasNavigatedRef.current) {
      return;
    }
    hasNavigatedRef.current = true;
    setHasNavigated(true);
    clearNavigationTimeout();
    router.replace(route);
  };

  // Welcome carousel on first visit, otherwise Home (or launch ad).
  const homeOrWelcome = (): "/(tabs)" | "/onboarding/getStarted" =>
    needsWelcome ? "/onboarding/getStarted" : "/(tabs)";

  const goToHomeOrLaunchAd = async (
    fallback: LaunchAdHomeRoute | "/onboarding/getStarted" = homeOrWelcome(),
  ) => {
    if (hasNavigatedRef.current) {
      return;
    }
    hasNavigatedRef.current = true;
    setHasNavigated(true);
    clearNavigationTimeout();

    // First-time welcome: skip launch ad until after onboarding carousel
    if (fallback === "/onboarding/getStarted") {
      router.replace(fallback);
      return;
    }

    // Leave splash first — never wait on launch-ad network before navigating
    router.replace(fallback);
    try {
      const ad = await fetchActiveLaunchAdWithTimeout();
      if (ad?.image) {
        dispatch(setActiveLaunchAd({ ad, homeRoute: fallback }));
      }
    } catch (error) {
      console.warn("[SplashScreen] Launch ad skipped:", error);
    }
  };

  // Store FCM token when user is logged in
  const storeFCMToken = async () => {
    if (user?.id && !hasStoredFCMToken) {
      // try {
      //   console.log("Storing FCM token for user:", user.id);
      //   // Get FCM token
      //   const token = await fcmNotificationService.getFCMToken();
      //   if (token) {
      //     // Save token to database
      //     await fcmNotificationService.saveDeviceToken(user.id, token);
      //     console.log("FCM token stored successfully for user:", user.id);
      //     setHasStoredFCMToken(true);
      //   } else {
      //     console.log("No FCM token available");
      //   }
      // } catch (error) {
      //   console.error("Error storing FCM token:", error);
      // }
    }
  };

  // Check network connectivity - simplified approach
  // useEffect(() => {
  //   const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
  //     setIsOnline(state.isConnected ?? false);
  //     console.log("Network status:", state.isConnected);
  //   });

  //   return () => unsubscribe();
  // }, []);

  // Fade-in logo and hand off from native splash
  useEffect(() => {
    ExpoSplashScreen.hideAsync().catch(() => {});
    Animated.timing(logoOpacity, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, [logoOpacity]);

  // Run daily cache maintenance in the background to keep long-term app
  // performance stable without interrupting navigation/startup.
  useEffect(() => {
    cacheMaintenanceService.runIfDue().catch((error) => {
      console.warn("[SplashScreen] Cache maintenance failed:", error);
    });
  }, []);

  // Guest mode: welcome on first visit, then Home or launch ad
  useEffect(() => {
    if (!welcomeChecked || !isGuest || !userProfile) {
      return;
    }
    console.log("🚀 [HARD GUARD] Guest mode detected", {
      isGuest,
      needsWelcome,
    });
    setHasCheckedAuth(true);
    setHasFetchedProfile(true);
    setHasFetchedCenterPoint(true);
    if (needsWelcome) {
      navigateTo("/onboarding/getStarted");
    } else {
      goToHomeOrLaunchAd();
    }
  }, [isGuest, userProfile, welcomeChecked, needsWelcome]);

  useEffect(() => {
    const checkAuthAndNavigate = async () => {
      try {
        // If guest mode is already active, skip checks and allow navigation
        if (isGuest && userProfile) {
          console.log(
            "Guest mode detected on splash - setting up quick navigation"
          );
          setHasCheckedAuth(true);
          setHasFetchedProfile(true);
          setHasFetchedCenterPoint(true); // Mark center point as fetched to allow immediate navigation
          // Navigation will happen in the navigation effect
          return;
        }

        setHasCheckedAuth(true);
      } catch (error) {
        console.error("Error checking auth status:", error);
        dispatch(enterGuestMode());
        navigationTimeoutRef.current = setTimeout(() => {
          goToHomeOrLaunchAd();
        }, SPLASH_DURATION);
      }
    };

    checkAuthAndNavigate();

    // Safety timeout: unauthenticated users browse as guests, not login
    const safetyTimeout = setTimeout(() => {
      if (
        !hasNavigatedRef.current &&
        isRehydrated &&
        welcomeChecked &&
        !isGuest &&
        (!user || !isAuthenticated || user.id === "guest")
      ) {
        console.warn("Splash screen timeout - entering guest mode");
        dispatch(enterGuestMode());
        goToHomeOrLaunchAd();
      }
    }, MAX_WAIT_TIME);

    // Cleanup function
    return () => {
      clearNavigationTimeout();
      clearTimeout(safetyTimeout);
    };
  }, [dispatch, isGuest, userProfile, user, isAuthenticated, isRehydrated]);

  // Mount-once hard escape so auth/rehydrate updates cannot reset the timer.
  // Covers stuck loading (persisted OTP pending) and hung profile fetches.
  useEffect(() => {
    const hardEscape = setTimeout(() => {
      if (hasNavigatedRef.current) {
        return;
      }
      const auth = store.getState().auth;
      console.warn(
        "Splash hard escape - forcing navigation after",
        HARD_ESCAPE_MS,
        "ms",
      );
      if (
        !auth.isGuest &&
        (!auth.user || !auth.isAuthenticated || auth.user.id === "guest")
      ) {
        dispatch(enterGuestMode());
      }
      const merchant = auth.userProfile?.user_type === "merchant";
      goToHomeOrLaunchAd(merchant ? "/(tabs)/dashboard" : homeOrWelcome());
    }, HARD_ESCAPE_MS);

    return () => clearTimeout(hardEscape);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch user profile after authentication is complete
  useEffect(() => {
    const fetchProfileIfNeeded = async () => {
      // Skip profile fetch for guest mode - guest mode already has a profile set
      if (isGuest) {
        console.log("Guest mode detected - skipping profile fetch");
        setHasFetchedProfile(true);
        return;
      }

      if (
        hasCheckedAuth &&
        !loading &&
        isAuthenticated &&
        user &&
        !hasFetchedProfile
      ) {
        try {
          console.log("Fetching user profile...");
          const result = await dispatch(fetchUserProfile());

          // Check if the profile fetch was successful
          if (fetchUserProfile.fulfilled.match(result)) {
            console.log("Profile fetched successfully");
            setHasFetchedProfile(true);
          } else {
            console.log("Profile fetch failed, but continuing with navigation");
            // Check if it's an authentication error
            if (
              result.payload &&
              typeof result.payload === "string" &&
              (result.payload.includes("not authenticated") ||
                result.payload.includes("Invalid Refresh Token"))
            ) {
              console.log(
                "Authentication error detected - user will be redirected to login"
              );
            }
            setHasFetchedProfile(true);
          }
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
    isGuest,
    dispatch,
  ]);

  // Fetch center point data early in app lifecycle
  useEffect(() => {
    const fetchCenterPoint = async () => {
      if (!hasFetchedCenterPoint) {
        try {
          console.log("📍 [SplashScreen] Fetching center point...");
          const centerPoint = await centerPointService.getCenterPoint();
          if (centerPoint) {
            console.log(
              "📍 [SplashScreen] Center point fetched successfully:",
              {
                address: centerPoint.address,
                latitude: centerPoint.latitude,
                longitude: centerPoint.longitude,
              }
            );
          } else {
            console.log(
              "📍 [SplashScreen] No center point found, using default coordinates"
            );
          }
          setHasFetchedCenterPoint(true);
        } catch (error) {
          console.error(
            "📍 [SplashScreen] Error fetching center point:",
            error
          );
          setHasFetchedCenterPoint(true); // Mark as fetched to continue
        }
      }
    };

    fetchCenterPoint();
  }, [hasFetchedCenterPoint]);

  // Show notification consent dialog after user is authenticated and profile is fetched
  useEffect(() => {
    const showNotificationConsent = async () => {
      // Only show for authenticated, non-guest users who have completed profile
      if (
        !isAuthenticated ||
        !user ||
        !hasFetchedProfile ||
        isGuest ||
        hasShownNotificationConsent
      ) {
        return;
      }

      // Check if we should show the consent dialog
      const shouldShow =
        await notificationConsentService.shouldShowConsentDialog();
      if (!shouldShow) {
        setHasShownNotificationConsent(true);
        return;
      }

      // Check if user already consented
      const hasConsented = await notificationConsentService.hasUserConsented();
      if (hasConsented) {
        setHasShownNotificationConsent(true);
        return;
      }

      // Show consent dialog
      setHasShownNotificationConsent(true);
      await notificationConsentService.markConsentDialogShown();

      Alert.alert(
        "Enable Push Notifications",
        "Stay updated with order status, promotions, and more. Enable push notifications?",
        [
          {
            text: "Not Now",
            style: "cancel",
            onPress: async () => {
              await notificationConsentService.setUserConsent(false);
            },
          },
          {
            text: "Enable",
            onPress: async () => {
              // User consented, request permissions
              await notificationConsentService.setUserConsent(true);

              // Request permissions for OneSignal
              if (user.id) {
                await OneSignalSetup.requestPermissionsWithConsent(user.id);
              }

              // Request permissions for Expo push notifications
              if (user.id) {
                await pushNotificationService.registerWithConsent(user.id);
              }
            },
          },
        ],
        { cancelable: false }
      );
    };

    showNotificationConsent();
  }, [
    isAuthenticated,
    user,
    hasFetchedProfile,
    isGuest,
    hasShownNotificationConsent,
  ]);

  // Store FCM token when user is authenticated and profile is fetched
  useEffect(() => {
    if (isAuthenticated && user && hasFetchedProfile && !hasStoredFCMToken) {
      // storeFCMToken();
    }
  }, [isAuthenticated, user, hasFetchedProfile, hasStoredFCMToken]);

  // Handle navigation after auth check and profile fetch are complete
  useEffect(() => {
    // For guest mode, allow navigation immediately without waiting for center point
    const canNavigate = isGuest
      ? hasCheckedAuth &&
        !loading &&
        hasFetchedProfile &&
        welcomeChecked &&
        !hasNavigated
      : hasCheckedAuth &&
        !loading &&
        hasFetchedProfile &&
        hasFetchedCenterPoint &&
        welcomeChecked &&
        !hasNavigated;

    if (canNavigate) {
      // For guest mode, navigate immediately without delay
      const navigationDelay = isGuest ? 0 : SPLASH_DURATION;

      navigationTimeoutRef.current = setTimeout(() => {
        console.log("Navigation check:", {
          needsVerification,
          isAuthenticated,
          user: !!user,
          needsProfile,
          userProfile: !!userProfile,
          isInSignupProcess,
          error,
          isGuest,
        });

        // Guest mode - Home or launch ad
        if (isGuest && userProfile) {
          console.log("Guest mode detected - navigating to main app");
          goToHomeOrLaunchAd();
          return;
        }

        // No real session — browse as guest instead of showing login
        if (!isAuthenticated || !user || user.id === "guest") {
          console.log("User not authenticated - entering guest mode");
          dispatch(enterGuestMode());
          goToHomeOrLaunchAd();
          return;
        }

        // Auth errors (expired session) — treat as guest, not login wall
        if (
          error &&
          (error.includes("not authenticated") ||
            error.includes("Invalid Refresh Token"))
        ) {
          console.log("Authentication error detected - entering guest mode");
          dispatch(enterGuestMode());
          goToHomeOrLaunchAd();
          return;
        }

        if (!user && !userProfile && !isInSignupProcess) {
          console.log("Empty auth state - entering guest mode");
          dispatch(enterGuestMode());
          goToHomeOrLaunchAd();
          return;
        }

        if (needsVerification && user) {
          // User needs to verify email - navigate to login to show verification modal
          console.log("Navigating to login for verification");
          navigateTo("/onboarding/login");
        } else {
          // User is logged in - check if they need to complete profile
          if (needsProfile) {
            // User needs to complete profile - check if they're in signup process
            // Only navigate to UserType if explicitly in signup process
            if (isInSignupProcess === true) {
              // User is in signup process, navigate to UserType
              console.log("Navigating to UserType - user in signup process");
              navigateTo("/onboarding/UserType");
            } else {
              // User is not in signup process (undefined, false, or null), navigate to login
              // This handles cases where network failures might have caused issues
              console.log(
                "Navigating to login - user not in signup process (isInSignupProcess:",
                isInSignupProcess,
                ")"
              );
              navigateTo("/onboarding/login");
            }
          } else if (userProfile) {
            // User has complete profile - navigate based on user type
            console.log("User has complete profile, navigating to main app");
            
            // Register device with OneSignal (non-blocking)
            if (user?.id && !isGuest) {
              try {
                console.log("[OneSignal] Attempting to register device on splash screen");
                OneSignalSetup.subscribeAndSync(user.id).catch((err) => {
                  console.log("[OneSignal] Registration error (non-blocking):", err);
                });
              } catch (err) {
                console.log("[OneSignal] Registration error (non-blocking):", err);
              }
            }
            
            if (userProfile.user_type === "merchant") {
              // Merchants go to Dashboard screen (after launch ad if any)
              goToHomeOrLaunchAd("/(tabs)/dashboard");
            } else {
              goToHomeOrLaunchAd();
            }
          } else {
            // User is authenticated but no profile (e.g. transient fetch failure or new user)
            // Do not redirect to login - go to UserType for profile setup or main app
            if (needsProfile) {
              console.log(
                "User authenticated but no profile - navigating to UserType for profile setup"
              );
              navigateTo("/onboarding/UserType");
            } else {
              // Has needsProfile false but no userProfile (edge case) - still don't force login
              console.log(
                "User authenticated, profile state unclear - navigating to main app"
              );
              goToHomeOrLaunchAd();
            }
          }
        }
      }, navigationDelay);
    }

    // Cleanup function
    return () => {
      clearNavigationTimeout();
    };
  }, [
    hasCheckedAuth,
    loading,
    hasFetchedProfile,
    hasFetchedCenterPoint,
    isAuthenticated,
    user,
    needsProfile,
    userProfile,
    needsVerification,
    isInSignupProcess,
    isGuest,
    welcomeChecked,
    needsWelcome,
  ]);

  return (
    <View style={styles.container}>
      <Animated.Image
        source={imagePath.logoSplash}
        style={[styles.logo, { opacity: logoOpacity }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: widthToDp(80),
    height: heightToDp(80),
    resizeMode: "contain",
  },
});
