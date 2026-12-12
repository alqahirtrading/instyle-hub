import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import supabase from "../../constants/supabase";

// Configure how notifications are handled when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface PushNotificationPayload {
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

class PushNotificationService {
  private expoPushToken: string | null = null;
  private notificationListener: Notifications.Subscription | null = null;
  private responseListener: Notifications.Subscription | null = null;

  // Register for push notifications and get the Expo push token
  // This method checks existing permissions but does NOT auto-request
  public async registerForPushNotificationsAsync(): Promise<string | null> {
    let token: string | null = null;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      
      // Only proceed if permissions are already granted
      // Do NOT auto-request permissions - must be user-initiated
      if (existingStatus !== "granted") {
        console.log("Push notification permissions not granted. User must consent first.");
        return null;
      }

      try {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;
        if (!projectId) {
          throw new Error("Project ID not found");
        }

        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        console.log("Expo push token:", token);
      } catch (error) {
        console.error("Error getting push token:", error);
        return null;
      }
    } else {
      console.log("Must use physical device for Push Notifications");
    }

    this.expoPushToken = token;
    return token;
  }

  // Save device token to database
  public async saveDeviceToken(userId: string, token: string): Promise<void> {
    if (!token) return;

    try {
      const platform = Platform.OS as "ios" | "android" | "web";
      const deviceName = Device.deviceName || "Unknown Device";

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

  // Send push notification to a specific user
  public async sendPushNotification(
    userId: string,
    payload: PushNotificationPayload
  ): Promise<void> {
    try {
      const deviceTokens = await this.getDeviceTokens(userId);

      if (deviceTokens.length === 0) {
        console.log("No device tokens found for user:", userId);
        return;
      }

      const messages = deviceTokens.map((deviceToken) => ({
        to: deviceToken.token,
        title: payload.title,
        body: payload.body,
        data: payload.data || {},
        sound: payload.sound !== false ? "default" : undefined,
        badge: payload.badge,
        channelId: Platform.OS === "android" ? "default" : undefined,
      }));

      // Send notifications via Expo's push service
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages),
      });

      const result = await response.json();
      console.log("Push notification sent:", result);
    } catch (error) {
      console.error("Error sending push notification:", error);
    }
  }

  // Send push notification to multiple users
  public async sendPushNotificationToUsers(
    userIds: string[],
    payload: PushNotificationPayload
  ): Promise<void> {
    const promises = userIds.map((userId) =>
      this.sendPushNotification(userId, payload)
    );
    await Promise.all(promises);
  }

  // Schedule a local notification
  public async scheduleLocalNotification(
    payload: PushNotificationPayload,
    trigger?: Notifications.NotificationTriggerInput
  ): Promise<string> {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: payload.title,
        body: payload.body,
        data: payload.data || {},
        sound: payload.sound !== false,
        badge: payload.badge,
      },
      trigger: trigger || null,
    });

    return notificationId;
  }

  // Cancel a scheduled notification
  public async cancelScheduledNotification(
    notificationId: string
  ): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  }

  // Cancel all scheduled notifications
  public async cancelAllScheduledNotifications(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  // Set up notification listeners
  public setupNotificationListeners(
    onNotificationReceived?: (notification: Notifications.Notification) => void,
    onNotificationResponse?: (
      response: Notifications.NotificationResponse
    ) => void
  ): void {
    // Listener for notifications received while app is running
    this.notificationListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("Notification received:", notification);
        onNotificationReceived?.(notification);
      }
    );

    // Listener for user interactions with notifications
    this.responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("Notification response:", response);
        onNotificationResponse?.(response);
      });
  }

  // Remove notification listeners
  public removeNotificationListeners(): void {
    if (this.notificationListener) {
      this.notificationListener.remove();
      this.notificationListener = null;
    }

    if (this.responseListener) {
      this.responseListener.remove();
      this.responseListener = null;
    }
  }

  // Get notification permissions status
  public async getPermissionsStatus(): Promise<Notifications.NotificationPermissionsStatus> {
    return await Notifications.getPermissionsAsync();
  }

  // Request notification permissions
  public async requestPermissions(): Promise<Notifications.NotificationPermissionsStatus> {
    return await Notifications.requestPermissionsAsync();
  }

  // Get the current Expo push token
  public getExpoPushToken(): string | null {
    return this.expoPushToken;
  }

  // Initialize push notifications for a user (only if permissions already granted)
  public async initialize(userId: string): Promise<void> {
    try {
      // Register for push notifications (only works if permissions already granted)
      const token = await this.registerForPushNotificationsAsync();

      if (token) {
        // Save token to database
        await this.saveDeviceToken(userId, token);
      }

      // Set up listeners (works regardless of permissions)
      this.setupNotificationListeners();
    } catch (error) {
      console.error("Error initializing push notifications:", error);
    }
  }

  // Register with explicit user consent - requests permissions
  public async registerWithConsent(userId: string): Promise<string | null> {
    try {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }

      if (Device.isDevice) {
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        // Request permissions only if user has consented
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== "granted") {
          console.log("User declined push notification permissions");
          return null;
        }

        try {
          const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ??
            Constants.easConfig?.projectId;
          if (!projectId) {
            throw new Error("Project ID not found");
          }

          const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
          console.log("Expo push token:", token);
          this.expoPushToken = token;

          if (token && userId) {
            await this.saveDeviceToken(userId, token);
          }

          // Set up listeners
          this.setupNotificationListeners();

          return token;
        } catch (error) {
          console.error("Error getting push token:", error);
          return null;
        }
      } else {
        console.log("Must use physical device for Push Notifications");
        return null;
      }
    } catch (error) {
      console.error("Error registering with consent:", error);
      return null;
    }
  }

  // Cleanup
  public cleanup(): void {
    this.removeNotificationListeners();
    this.expoPushToken = null;
  }
}

// Export singleton instance
export const pushNotificationService = new PushNotificationService();
export default pushNotificationService;
