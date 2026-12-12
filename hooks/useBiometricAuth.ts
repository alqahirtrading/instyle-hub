import * as LocalAuthentication from "expo-local-authentication";
import { useEffect, useState } from "react";

export interface BiometricAuthState {
  isAvailable: boolean;
  isEnrolled: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export const useBiometricAuth = () => {
  const [state, setState] = useState<BiometricAuthState>({
    isAvailable: false,
    isEnrolled: false,
    supportedTypes: [],
    isAuthenticated: false,
    isLoading: true,
    error: null,
  });

  // Check biometric availability on mount
  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const isAvailable = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const supportedTypes =
        await LocalAuthentication.supportedAuthenticationTypesAsync();

      setState((prev) => ({
        ...prev,
        isAvailable,
        isEnrolled,
        supportedTypes,
        isLoading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to check biometric availability",
      }));
    }
  };

  const authenticate = async (reason?: string): Promise<boolean> => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: reason || "Authenticate to continue",
        cancelLabel: "Cancel",
        fallbackLabel: "Use Password",
        disableDeviceFallback: false,
      });

      setState((prev) => ({
        ...prev,
        isAuthenticated: result.success,
        isLoading: false,
      }));

      return result.success;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Authentication failed",
      }));
      return false;
    }
  };

  const getBiometricTypeName = (): string => {
    if (
      state.supportedTypes.includes(
        LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
      )
    ) {
      return "Face ID";
    }
    if (
      state.supportedTypes.includes(
        LocalAuthentication.AuthenticationType.FINGERPRINT
      )
    ) {
      return "Fingerprint";
    }
    if (
      state.supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)
    ) {
      return "Iris";
    }
    return "Biometric";
  };

  const canUseBiometric = (): boolean => {
    return state.isAvailable && state.isEnrolled && !state.isLoading;
  };

  return {
    ...state,
    authenticate,
    checkBiometricAvailability,
    getBiometricTypeName,
    canUseBiometric,
  };
};
