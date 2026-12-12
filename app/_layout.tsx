import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import {
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { router, Stack, useLocalSearchParams, useSegments } from "expo-router";
import * as ExpoSplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import "react-native-gesture-handler";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { BackHandler, Platform, ToastAndroid } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { NotificationHandler } from "../components/NotificationHandler";
import { NotificationProvider } from "../components/NotificationProvider";
import GuestSessionBootstrap from "../components/GuestSessionBootstrap";
import LaunchAdModal from "../components/LaunchAdModal";
import UrgentCartNotice from "../components/UrgentCartNotice";
import OfflineGate from "../components/OfflineGate";
import { persistor, store } from "../src/store/store";

import { useColorScheme } from "@/hooks/useColorScheme";
import {
  focusHomeTab,
  isMerchantSession,
} from "@/src/utils/goBackWithinApp";

// Hold native splash until the JS splash screen mounts and hides it.
ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

// Buffer shim for React Navigation query parameter parsing
// eslint-disable-next-line
global.Buffer = global.Buffer || require("buffer").Buffer;

/** Home tab, or the merchant dashboard. These are the screens that can leave the app. */
function isAppHome(segments: string[], merchant: boolean) {
  if (segments[0] !== "(tabs)") return false;
  const section = segments[1];
  const nested = segments[2];
  if (merchant) return section === "dashboard" && !nested;
  return (!section || section === "index") && (!nested || nested === "index");
}

function AndroidBackHandler() {
  const segments = useSegments();
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  useEffect(() => {
    if (Platform.OS !== "android") return;

    let lastBackPress = 0;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        const current = segmentsRef.current as string[];
        const merchant = isMerchantSession();
        const onHome = isAppHome(current, merchant);
        // A tab with nothing stacked on it. Categories, Account, Cart, and so on.
        const onAnotherTab =
          current[0] === "(tabs)" && current.length <= 2 && !onHome;
        // Urgent delivery and other screens pushed on top of a tab.
        const screenOnTopOfTab =
          current[0] === "(tabs)" && current.length > 2 && !onHome;

        if (screenOnTopOfTab || current[0] !== "(tabs)") {
          if (router.canDismiss()) {
            router.back();
          } else {
            focusHomeTab();
          }
          return true;
        }

        if (onAnotherTab) {
          focusHomeTab();
          return true;
        }

        const now = Date.now();
        if (now - lastBackPress < 2000) {
          BackHandler.exitApp();
          return true;
        }

        lastBackPress = now;
        ToastAndroid.show(
          "Please press twice to close the app",
          ToastAndroid.SHORT,
        );
        return true;
      },
    );

    return () => subscription.remove();
  }, []);

  return null;
}

function RootLayout() {
  // const { user } = useSelector((state: RootState) => state.auth);

  // useEffect(() => {
  //   OneSignalSetup.initialize();
  // }, []);

  // useEffect(() => {
  //   if (user?.id) {
  //     OneSignalSetup.subscribeAndSync(user.id);
  //   }
  // }, [user?.id]);

  const colorScheme = useColorScheme();
  const params = useLocalSearchParams();
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  // Check for OAuth callback tokens in URL parameters
  useEffect(() => {
    const checkOAuthCallback = () => {
      const access_token = params.access_token as string;
      const refresh_token = params.refresh_token as string;

      if (access_token && refresh_token) {
        console.log(
          "OAuth callback detected in root layout, redirecting to callback..."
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

  // OneSignal is initialized inside <OneSignalInitializer/> after Provider.

  // Never leave the native splash up forever if fonts fail to load.
  useEffect(() => {
    const timer = setTimeout(() => {
      ExpoSplashScreen.hideAsync().catch(() => {});
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  if (!loaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <GuestSessionBootstrap />
          <AndroidBackHandler />
          <OfflineGate>
            <NotificationProvider>
              <NotificationHandler>
                <GestureHandlerRootView style={{ flex: 1 }}>
                  <ThemeProvider value={DefaultTheme}>
                    <BottomSheetModalProvider>
                      <Stack>
                      <Stack.Screen
                        name="index"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="(tabs)"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/getStarted"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/login"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/QuickSignup"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/UserType"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/CreateUser"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/MerchantRegistration"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/CustomerRegistration"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/forgotPassword"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/verifyOTP"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/newPassword"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="onboarding/passwordResetSuccess"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="auth/callback"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="allCategories"
                        options={{ headerShown: false }}
                      />

                      <Stack.Screen
                        name="NotificationScreen"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="TestNotifications"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="TestPushNotifications"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="AskLocationAccess"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="EnterLocationManually"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="selectLocation"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="SearchResults"
                        options={{
                          headerShown: false,
                          animation:
                            Platform.OS === "android" ? "fade" : "default",
                          animationDuration:
                            Platform.OS === "android" ? 160 : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="requestRefund"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="myRefunds"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="merchantRefunds"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="mostSoldItems"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="pendingOrders"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="allReviews"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="subcategories"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="invoices"
                        options={{ headerShown: false }}
                      />
                       <Stack.Screen
                        name="invoiceDetail"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="earnings"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="productDetail"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="checkout"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="paymentSuccess"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="addNewProduct"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="profileDetails"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="privacyPolicyCustomer"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="privacyPolicyMerchant"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="orderDetail"
                        options={{ headerShown: false }}
                      />

                      <Stack.Screen
                        name="myOrders"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="trackMyOrder"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="addNewAddress"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="writeReview"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="bankDetails"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="settings"
                        options={{ headerShown: false }}
                      />

                      <Stack.Screen name="+not-found" />
                    </Stack>
                    <LaunchAdModal />
                    <UrgentCartNotice />
                    <StatusBar style="auto" />
                    <Toast />
                    </BottomSheetModalProvider>
                  </ThemeProvider>
                </GestureHandlerRootView>
              </NotificationHandler>
            </NotificationProvider>
          </OfflineGate>
        </PersistGate>
      </Provider>
    </SafeAreaProvider>
  );
}

export default RootLayout;
