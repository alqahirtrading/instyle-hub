import AsyncStorage from "@react-native-async-storage/async-storage";

const NOTIFICATION_CONSENT_KEY = "notification_consent";
const NOTIFICATION_CONSENT_SHOWN_KEY = "notification_consent_shown";

class NotificationConsentService {
  /**
   * Check if user has consented to push notifications
   */
  public async hasUserConsented(): Promise<boolean> {
    try {
      const consent = await AsyncStorage.getItem(NOTIFICATION_CONSENT_KEY);
      return consent === "true";
    } catch (error) {
      console.error("Error checking notification consent:", error);
      return false;
    }
  }

  /**
   * Set user consent preference
   */
  public async setUserConsent(consented: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(
        NOTIFICATION_CONSENT_KEY,
        consented ? "true" : "false"
      );
    } catch (error) {
      console.error("Error setting notification consent:", error);
    }
  }

  /**
   * Check if consent dialog has been shown to user
   */
  public async shouldShowConsentDialog(): Promise<boolean> {
    try {
      const shown = await AsyncStorage.getItem(NOTIFICATION_CONSENT_SHOWN_KEY);
      return shown !== "true";
    } catch (error) {
      console.error("Error checking if consent dialog was shown:", error);
      return true; // Default to showing if we can't check
    }
  }

  /**
   * Mark consent dialog as shown
   */
  public async markConsentDialogShown(): Promise<void> {
    try {
      await AsyncStorage.setItem(NOTIFICATION_CONSENT_SHOWN_KEY, "true");
    } catch (error) {
      console.error("Error marking consent dialog as shown:", error);
    }
  }

  /**
   * Reset consent (useful for testing or if user wants to see dialog again)
   */
  public async resetConsent(): Promise<void> {
    try {
      await AsyncStorage.removeItem(NOTIFICATION_CONSENT_KEY);
      await AsyncStorage.removeItem(NOTIFICATION_CONSENT_SHOWN_KEY);
    } catch (error) {
      console.error("Error resetting notification consent:", error);
    }
  }
}

// Export singleton instance
export const notificationConsentService = new NotificationConsentService();
export default notificationConsentService;

