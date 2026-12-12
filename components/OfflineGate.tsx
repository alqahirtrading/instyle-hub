import { Ionicons } from "@expo/vector-icons";
import * as ExpoSplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useColorScheme } from "../hooks/useColorScheme";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import CustomButton from "./ui/CustomButton";

type OfflineGateProps = {
  children: React.ReactNode;
};

/**
 * Blocks the app with a full-screen offline message when there is no internet.
 * While connectivity is still unknown, shows a blank hold screen to prevent
 * the splash → failed-load flicker.
 */
const UNKNOWN_MAX_MS = 4000;

export default function OfflineGate({ children }: OfflineGateProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { status, refresh } = useNetworkStatus();
  const [retrying, setRetrying] = useState(false);
  const [unknownTimedOut, setUnknownTimedOut] = useState(false);

  // Never leave the native splash up forever if connectivity stays unknown.
  useEffect(() => {
    const timer = setTimeout(() => {
      setUnknownTimedOut(true);
      ExpoSplashScreen.hideAsync().catch(() => {});
    }, UNKNOWN_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  // Hide the native splash as soon as we leave "unknown". This runs on every
  // launch path, including cold product deep links that skip app/index.
  useEffect(() => {
    if (status !== "unknown") {
      ExpoSplashScreen.hideAsync().catch(() => {});
    }
  }, [status]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await refresh();
    } finally {
      setRetrying(false);
    }
  };

  // After timeout, stop blocking the tree so splash/home can mount.
  if (status === "unknown" && !unknownTimedOut) {
    return <View style={[styles.hold, { backgroundColor: colors.background }]} />;
  }

  if (status === "offline") {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={["top", "bottom"]}
      >
        <View style={styles.content}>
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: colors.primaryLight },
            ]}
          >
            <Ionicons
              name="cloud-offline-outline"
              size={widthToDp(14)}
              color={colors.primary}
            />
          </View>

          <Text style={[styles.title, { color: colors.darkText }]}>
            No internet connection
          </Text>
          <Text style={[styles.message, { color: colors.secondaryText }]}>
            Please check your Wi‑Fi or mobile data and try again to continue
            using Instyle Hub.
          </Text>

          <CustomButton
            title="Try again"
            onPress={handleRetry}
            loading={retrying}
            containerStyle={styles.button}
          />
        </View>
      </SafeAreaView>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  hold: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: widthToDp(8),
  },
  iconWrap: {
    width: widthToDp(22),
    height: widthToDp(22),
    borderRadius: widthToDp(11),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: heightToDp(3),
  },
  title: {
    fontSize: widthToDp(5.5),
    fontWeight: "700",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(1.2),
  },
  message: {
    fontSize: widthToDp(3.8),
    fontFamily: "Poppins",
    fontWeight: "400",
    textAlign: "center",
    lineHeight: widthToDp(5.5),
    marginBottom: heightToDp(4),
    maxWidth: widthToDp(80),
  },
  button: {
    minWidth: widthToDp(45),
  },
});
