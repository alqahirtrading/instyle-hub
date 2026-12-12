import AsyncStorage from "@react-native-async-storage/async-storage";

// Credential storage functions
export const storeCredentials = async (email: string, password: string) => {
  try {
    await AsyncStorage.setItem("stored_email", email);
    await AsyncStorage.setItem("stored_password", password);
    console.log("🔐 Credentials stored in AsyncStorage for biometric login");
  } catch (error) {
    console.error("Error storing credentials:", error);
  }
};

// Get stored credentials from AsyncStorage
export const getStoredCredentials = async () => {
  try {
    const email = await AsyncStorage.getItem("stored_email");
    const password = await AsyncStorage.getItem("stored_password");

    if (email && password) {
      console.log("🔐 Found stored credentials in AsyncStorage");
      return { email, password };
    }

    console.log("🔐 No stored credentials found in AsyncStorage");
    return null;
  } catch (error) {
    console.error("Error getting stored credentials:", error);
    return null;
  }
};

// Check if biometric login is available (has stored credentials)
export const isBiometricLoginAvailable = async () => {
  try {
    const credentials = await getStoredCredentials();
    return credentials !== null;
  } catch (error) {
    console.error("Error checking biometric login availability:", error);
    return false;
  }
};

export const clearStoredCredentials = async () => {
  try {
    await AsyncStorage.removeItem("stored_email");
    await AsyncStorage.removeItem("stored_password");
  } catch (error) {
    console.error("Error clearing credentials:", error);
  }
};

export const clearUserDataKeepCredentials = async () => {
  try {
    // Clear all auth-related data except credentials
    await AsyncStorage.removeItem("user");
    await AsyncStorage.removeItem("userProfile");
    await AsyncStorage.removeItem("auth_token");
    await AsyncStorage.removeItem("refresh_token");
    // Clear app state (last screen, etc.) so next user doesn't get restored to previous user's screen
    await AsyncStorage.removeItem("app_state");
  } catch (error) {
    console.error("Error clearing user data:", error);
  }
};
