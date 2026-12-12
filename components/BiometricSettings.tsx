import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import {
  Alert,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useBiometricAuth } from "../hooks/useBiometricAuth";
import { useColorScheme } from "../hooks/useColorScheme";

const BIOMETRIC_ENABLED_KEY = "biometric_enabled";

interface BiometricSettingsProps {
  onToggle?: (enabled: boolean) => void;
}

export default function BiometricSettings({
  onToggle,
}: BiometricSettingsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const { canUseBiometric, getBiometricTypeName, authenticate } =
    useBiometricAuth();
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadBiometricSettings();
  }, []);

  const loadBiometricSettings = async () => {
    try {
      const enabled = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
      setIsEnabled(enabled === "true");
    } catch (error) {
      console.error("Error loading biometric settings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = async (value: boolean) => {
    if (value) {
      // User wants to enable biometric - authenticate first
      const success = await authenticate(
        "Enable biometric authentication for quick login"
      );

      if (success) {
        await saveBiometricSettings(true);
        setIsEnabled(true);
        onToggle?.(true);
        Alert.alert(
          "Biometric Enabled",
          `${getBiometricTypeName()} authentication has been enabled for quick login.`,
          [{ text: "OK" }]
        );
      } else {
        Alert.alert(
          "Authentication Required",
          "You must authenticate with your biometric to enable this feature.",
          [{ text: "OK" }]
        );
      }
    } else {
      // User wants to disable biometric
      Alert.alert(
        "Disable Biometric Login",
        "Are you sure you want to disable biometric authentication?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Disable",
            style: "destructive",
            onPress: async () => {
              await saveBiometricSettings(false);
              setIsEnabled(false);
              onToggle?.(false);
            },
          },
        ]
      );
    }
  };

  const saveBiometricSettings = async (enabled: boolean) => {
    try {
      await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, enabled.toString());
    } catch (error) {
      console.error("Error saving biometric settings:", error);
    }
  };

  const handleTestBiometric = async () => {
    const success = await authenticate("Test your biometric authentication");

    Alert.alert(
      success ? "Success" : "Failed",
      success
        ? "Biometric authentication is working correctly!"
        : "Biometric authentication failed. Please try again.",
      [{ text: "OK" }]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
          Loading biometric settings...
        </Text>
      </View>
    );
  }

  if (!canUseBiometric()) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Ionicons
            name="finger-print-outline"
            size={24}
            color={colors.secondaryText}
          />
          <Text style={[styles.title, { color: colors.darkText }]}>
            Biometric Authentication
          </Text>
        </View>
        <Text style={[styles.unavailableText, { color: colors.secondaryText }]}>
          Biometric authentication is not available on this device or not set
          up.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons
          name={
            getBiometricTypeName() === "Face ID"
              ? "face-recognition-outline"
              : "finger-print-outline"
          }
          size={24}
          color={colors.primary}
        />
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.darkText }]}>
            {getBiometricTypeName()} Login
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            Use {getBiometricTypeName().toLowerCase()} for quick authentication
          </Text>
        </View>
        <Switch
          value={isEnabled}
          onValueChange={handleToggle}
          trackColor={{ false: colors.lightGray, true: colors.primary + "40" }}
          thumbColor={isEnabled ? colors.primary : colors.mediumGray}
        />
      </View>

      {isEnabled && (
        <TouchableOpacity
          style={[styles.testButton, { borderColor: colors.primary }]}
          onPress={handleTestBiometric}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={[styles.testButtonText, { color: colors.primary }]}>
            Test {getBiometricTypeName()}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: heightToDp(1),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: heightToDp(1.5),
  },
  titleContainer: {
    flex: 1,
    marginLeft: widthToDp(3),
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    marginTop: 2,
  },
  testButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    paddingVertical: heightToDp(1),
    paddingHorizontal: widthToDp(4),
    borderRadius: 8,
    marginTop: heightToDp(1),
    alignSelf: "flex-start",
  },
  testButtonText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
    marginLeft: widthToDp(1),
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    textAlign: "center",
    paddingVertical: heightToDp(2),
  },
  unavailableText: {
    fontSize: 14,
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    textAlign: "center",
    paddingVertical: heightToDp(1),
    // lineHeight: 20,
  },
});
