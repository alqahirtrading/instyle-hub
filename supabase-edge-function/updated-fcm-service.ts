import messaging from "@react-native-firebase/messaging";
import { Alert, Platform } from "react-native";
import supabase from "../../constants/supabase";

export interface FCMNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: boolean;
  badge?: number;
}

export interface DeviceToken {
  id: string;
  user_id: string;
  token: string;
  platform: "ios" | "android" | "web";
  device_name?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

class FCMNotificationService {
  private fcmToken: string | null = null;

  // Request permission for push notifications
  public async requestPermission(): Promise<boolean> {
    try {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        console.log("Authorization status:", authStatus);
        return true;
      } else {
        console.log("Permission not granted");
        return false;
      }
    } catch (error) {
      console.error("Error requesting permission:", error);
      return false;
    }
  }

  // Get FCM token
  public async getFCMToken(): Promise<string | null> {
    try {
      const hasPermission = await this.requestPermission();
      if (!hasPermission) {
        console.log("No permission for push notifications");
        return null;
      }

      const token = await messaging().getToken();
      console.log("FCM Token:", token);
      this.fcmToken = token;
      return token;
    } catch (error) {
      console.error("Error getting FCM token:", error);
      return null;
    }
  }

  // Save device token to database
  public async saveDeviceToken(userId: string, token: string): Promise<void> {
    if (!token) return;

    try {
      const platform = Platform.OS as "ios" | "android" | "web";
      const deviceName =
        Platform.OS === "ios" ? "iOS Device" : "Android Device";

      // Check if token already exists
      const { data: existingToken } = await supabase
        .from("device_tokens")
        .select("id")
        .eq("user_id", userId)
        .eq("token", token)
        .single();

      if (existingToken) {
        // Update existing token
        await supabase
          .from("device_tokens")
          .update({
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingToken.id);
      } else {
        // Insert new token
        await supabase.from("device_tokens").insert({
          user_id: userId,
          token,
          platform,
          device_name: deviceName,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("Error saving device token:", error);
    }
  }

  // Remove device token from database
  public async removeDeviceToken(userId: string, token: string): Promise<void> {
    try {
      await supabase
        .from("device_tokens")
        .update({ is_active: false })
        .eq("user_id", userId)
        .eq("token", token);
    } catch (error) {
      console.error("Error removing device token:", error);
    }
  }

  // Get all active device tokens for a user
  public async getDeviceTokens(userId: string): Promise<DeviceToken[]> {
    try {
      const { data, error } = await supabase
        .from("device_tokens")
        .select("*")
        .eq("user_id", userId)
        .eq("is_active", true);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting device tokens:", error);
      return [];
    }
  }

  // ✅ REAL: Send push notification using Supabase Edge Function
  public async sendPushNotification(
    userId: string,
    payload: FCMNotificationPayload
  ): Promise<void> {
    try {
      // Get Supabase URL and anon key from your environment
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error("Missing Supabase environment variables");
      }

      const response = await fetch(
        `${supabaseUrl}/functions/v1/send-notification`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${supabaseAnonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            userId,
            notification: {
              title: payload.title,
              body: payload.body,
              data: payload.data || {},
            },
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        console.log("Notification sent successfully:", result);

        Alert.alert(
          "Success",
          `Notification sent to ${result.tokensCount} device(s)!`
        );
      } else {
        const errorData = await response.json();
        console.error("Edge Function error:", errorData);

        if (response.status === 404) {
          Alert.alert(
            "No Tokens Found",
            "No active device tokens found for this user. Make sure they have logged in."
          );
        } else {
          throw new Error(
            `Edge Function error: ${errorData.error || "Unknown error"}`
          );
        }
      }
    } catch (error) {
      console.error("Error sending push notification:", error);
      Alert.alert("Error", `Failed to send notification: ${error.message}`);
    }
  }

  // Send push notification to multiple users
  public async sendPushNotificationToUsers(
    userIds: string[],
    payload: FCMNotificationPayload
  ): Promise<void> {
    const promises = userIds.map((userId) =>
      this.sendPushNotification(userId, payload)
    );
    await Promise.all(promises);
  }

  // Set up message handlers
  public setupMessageHandlers(): void {
    // Handle background messages
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      console.log("Message handled in the background!", remoteMessage);
    });

    // Handle foreground messages
    messaging().onMessage(async (remoteMessage) => {
      console.log("A new FCM message arrived!", remoteMessage);

      // Show alert for foreground messages
      Alert.alert(
        remoteMessage.notification?.title || "New Message",
        remoteMessage.notification?.body || "You have a new message"
      );
    });

    // Handle notification taps
    messaging().onNotificationOpenedApp((remoteMessage) => {
      console.log(
        "Notification caused app to open from background state:",
        remoteMessage
      );
    });

    // Check if app was opened from a notification
    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) {
          console.log(
            "Notification caused app to open from quit state:",
            remoteMessage
          );
        }
      });
  }

  // Initialize FCM for a user
  public async initialize(userId: string): Promise<void> {
    try {
      // Get FCM token
      const token = await this.getFCMToken();

      if (token) {
        // Save token to database
        await this.saveDeviceToken(userId, token);
      }

      // Set up message handlers
      this.setupMessageHandlers();

      // Listen for token refresh
      messaging().onTokenRefresh(async (newToken) => {
        console.log("FCM token refreshed:", newToken);
        this.fcmToken = newToken;
        await this.saveDeviceToken(userId, newToken);
      });
    } catch (error) {
      console.error("Error initializing FCM:", error);
    }
  }

  // Get the current FCM token
  public getCurrentToken(): string | null {
    return this.fcmToken;
  }

  // Cleanup
  public cleanup(): void {
    this.fcmToken = null;
  }
}

// Export singleton instance
export const fcmNotificationService = new FCMNotificationService();
export default fcmNotificationService;
