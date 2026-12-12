import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import { useBiometricAuth } from "../hooks/useBiometricAuth";
import { useColorScheme } from "../hooks/useColorScheme";

interface BiometricLoginProps {
  onSuccess: () => void;
  onFallback?: () => void;
  title?: string;
  subtitle?: string;
  showFallback?: boolean;
}

export default function BiometricLogin({
  onSuccess,
  onFallback,
  title = "Quick Login",
  subtitle = "Use your biometric to sign in",
  showFallback = true,
}: BiometricLoginProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const {
    isAvailable,
    isEnrolled,
    isLoading,
    error,
    authenticate,
    getBiometricTypeName,
    canUseBiometric,
  } = useBiometricAuth();

  const handleBiometricAuth = async () => {
    const success = await authenticate("Sign in to your account");

    if (success) {
      onSuccess();
    } else {
      Alert.alert(
        "Authentication Failed",
        "Biometric authentication was not successful. Please try again.",
        [{ text: "OK" }]
      );
    }
  };

  const handleFallback = () => {
    if (onFallback) {
      onFallback();
    }
  };

  // Don't render if biometric is not available or not enrolled
  if (!canUseBiometric()) {
    return null;
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
          Checking biometric availability...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Ionicons name="warning-outline" size={48} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        {showFallback && (
          <TouchableOpacity
            style={[styles.fallbackButton, { borderColor: colors.primary }]}
            onPress={handleFallback}
          >
            <Text
              style={[styles.fallbackButtonText, { color: colors.primary }]}
            >
              Use Password Instead
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: colors.primary + "20" },
        ]}
      >
        <Ionicons
          name={
            getBiometricTypeName() === "Face ID"
              ? "face-recognition-outline"
              : "finger-print-outline"
          }
          size={48}
          color={colors.primary}
        />
      </View>

      <Text style={[styles.title, { color: colors.darkText }]}>{title}</Text>

      <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
        {subtitle}
      </Text>

      <TouchableOpacity
        style={[styles.biometricButton, { backgroundColor: colors.primary }]}
        onPress={handleBiometricAuth}
        activeOpacity={0.8}
      >
        <Ionicons
          name={
            getBiometricTypeName() === "Face ID"
              ? "face-recognition"
              : "finger-print"
          }
          size={24}
          color="white"
        />
        <Text style={styles.biometricButtonText}>
          Use {getBiometricTypeName()}
        </Text>
      </TouchableOpacity>

      {showFallback && (
        <TouchableOpacity
          style={[styles.fallbackButton, { borderColor: colors.primary }]}
          onPress={handleFallback}
        >
          <Text style={[styles.fallbackButtonText, { color: colors.primary }]}>
            Use Password Instead
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingVertical: heightToDp(4),
    paddingHorizontal: widthToDp(8),
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: heightToDp(2),
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(1),
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    textAlign: "center",
    marginBottom: heightToDp(3),
    // lineHeight: 22,
  },
  biometricButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: heightToDp(2),
    paddingHorizontal: widthToDp(8),
    borderRadius: 12,
    marginBottom: heightToDp(2),
    minWidth: widthToDp(60),
  },
  biometricButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginLeft: widthToDp(2),
  },
  fallbackButton: {
    borderWidth: 1,
    paddingVertical: heightToDp(1.5),
    paddingHorizontal: widthToDp(6),
    borderRadius: 8,
  },
  fallbackButtonText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "400",
    fontFamily: "SF Pro Display",
    marginTop: heightToDp(1),
  },
  errorText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: heightToDp(2),
  },
});
