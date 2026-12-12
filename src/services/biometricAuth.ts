import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import supabase from "../../constants/supabase";

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  user?: any;
}

export interface BiometricSetupResult {
  success: boolean;
  error?: string;
}

// Storage keys
const BIOMETRIC_ENABLED_KEY = "biometric_enabled";
const BIOMETRIC_USER_ID_KEY = "biometric_user_id";
const BIOMETRIC_USER_EMAIL_KEY = "biometric_user_email";

/**
 * Check if biometric authentication is available on the device
 */
export const isBiometricAvailable = async (): Promise<boolean> => {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    return hasHardware && isEnrolled;
  } catch (error) {
    console.error("Error checking biometric availability:", error);
    return false;
  }
};

/**
 * Get available biometric types
 */
export const getBiometricTypes = async (): Promise<
  LocalAuthentication.AuthenticationType[]
> => {
  try {
    return await LocalAuthentication.supportedAuthenticationTypesAsync();
  } catch (error) {
    console.error("Error getting biometric types:", error);
    return [];
  }
};

/**
 * Setup biometric authentication for a user
 */
export const setupBiometricAuth = async (
  userId: string,
  userEmail: string
): Promise<BiometricSetupResult> => {
  try {
    console.log("🔐 Setting up biometric authentication for user:", userId);

    // Check if biometric is available
    const isAvailable = await isBiometricAvailable();
    console.log("🔐 Biometric available:", isAvailable);

    if (!isAvailable) {
      return {
        success: false,
        error: "Biometric authentication is not available on this device",
      };
    }

    // Authenticate with biometric to setup
    console.log("🔐 Prompting user for biometric authentication...");
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Enable biometric login for your account",
      cancelLabel: "Cancel",
      fallbackLabel: "Use Password",
      disableDeviceFallback: false,
    });

    console.log("🔐 Biometric authentication result:", result);

    if (!result.success) {
      return {
        success: false,
        error: "Biometric authentication was cancelled or failed",
      };
    }

    // Store biometric settings in local storage
    console.log("🔐 Storing biometric settings in local storage...");
    await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, "true");
    await AsyncStorage.setItem(BIOMETRIC_USER_ID_KEY, userId);
    await AsyncStorage.setItem(BIOMETRIC_USER_EMAIL_KEY, userEmail);

    // Update user record in Supabase
    console.log("🔐 Updating Supabase with biometric settings...");
    const { error: updateError } = await supabase
      .from("users")
      .update({
        biometric_enabled: true,
        biometric_setup_date: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateError) {
      console.error(
        "🔐 Error updating biometric settings in Supabase:",
        updateError
      );
      // Don't fail the setup if Supabase update fails
    } else {
      console.log("🔐 Supabase updated successfully");
    }

    console.log("🔐 Biometric authentication setup successful");
    return { success: true };
  } catch (error) {
    console.error("Error setting up biometric authentication:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to setup biometric authentication",
    };
  }
};

/**
 * Check if biometric authentication is enabled for the current user
 */
export const isBiometricEnabled = async (): Promise<boolean> => {
  try {
    const enabled = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
    return enabled === "true";
  } catch (error) {
    console.error("Error checking biometric status:", error);
    return false;
  }
};

/**
 * Get stored biometric user info
 */
export const getBiometricUserInfo = async (): Promise<{
  userId: string;
  userEmail: string;
} | null> => {
  try {
    const userId = await AsyncStorage.getItem(BIOMETRIC_USER_ID_KEY);
    const userEmail = await AsyncStorage.getItem(BIOMETRIC_USER_EMAIL_KEY);

    if (userId && userEmail) {
      return { userId, userEmail };
    }
    return null;
  } catch (error) {
    console.error("Error getting biometric user info:", error);
    return null;
  }
};

/**
 * Authenticate using biometric
 */
export const authenticateWithBiometric =
  async (): Promise<BiometricAuthResult> => {
    try {
      console.log("Starting biometric authentication...");

      // Check if biometric is available
      const isAvailable = await isBiometricAvailable();
      if (!isAvailable) {
        return {
          success: false,
          error: "Biometric authentication is not available on this device",
        };
      }

      // Check if biometric is enabled
      const isEnabled = await isBiometricEnabled();
      if (!isEnabled) {
        return {
          success: false,
          error: "Biometric authentication is not enabled",
        };
      }

      // Get stored user info
      const userInfo = await getBiometricUserInfo();
      if (!userInfo) {
        return {
          success: false,
          error: "No biometric user information found",
        };
      }

      // Authenticate with biometric
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Login with biometric",
        cancelLabel: "Cancel",
        fallbackLabel: "Use Password",
        disableDeviceFallback: false,
      });

      if (!result.success) {
        return {
          success: false,
          error: "Biometric authentication failed or was cancelled",
        };
      }

      // Get user from Supabase using stored user ID
      const { data: user, error: userError } = await supabase
        .from("users")
        .select("*")
        .eq("id", userInfo.userId)
        .single();

      if (userError || !user) {
        return {
          success: false,
          error: "User not found in database",
        };
      }

      // Update last biometric login timestamp
      await supabase
        .from("users")
        .update({
          last_biometric_login: new Date().toISOString(),
        })
        .eq("id", userInfo.userId);

      console.log("Biometric authentication successful");
      return {
        success: true,
        user: user,
      };
    } catch (error) {
      console.error("Error during biometric authentication:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Biometric authentication failed",
      };
    }
  };

/**
 * Disable biometric authentication
 */
export const disableBiometricAuth = async (
  userId: string
): Promise<BiometricSetupResult> => {
  try {
    console.log("Disabling biometric authentication...");

    // Remove from local storage
    await AsyncStorage.removeItem(BIOMETRIC_ENABLED_KEY);
    await AsyncStorage.removeItem(BIOMETRIC_USER_ID_KEY);
    await AsyncStorage.removeItem(BIOMETRIC_USER_EMAIL_KEY);

    // Update user record in Supabase
    const { error: updateError } = await supabase
      .from("users")
      .update({
        biometric_enabled: false,
        biometric_setup_date: null,
        last_biometric_login: null,
      })
      .eq("id", userId);

    if (updateError) {
      console.error(
        "Error updating biometric settings in Supabase:",
        updateError
      );
      return {
        success: false,
        error: "Failed to update biometric settings in database",
      };
    }

    console.log("Biometric authentication disabled successfully");
    return { success: true };
  } catch (error) {
    console.error("Error disabling biometric authentication:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to disable biometric authentication",
    };
  }
};

/**
 * Check if user has biometric enabled in database
 */
export const checkBiometricStatusInDatabase = async (
  userId: string
): Promise<boolean> => {
  try {
    const { data: user, error } = await supabase
      .from("users")
      .select("biometric_enabled")
      .eq("id", userId)
      .single();

    if (error || !user) {
      console.error("Error checking biometric status in database:", error);
      return false;
    }

    return user.biometric_enabled || false;
  } catch (error) {
    console.error("Error checking biometric status:", error);
    return false;
  }
};
