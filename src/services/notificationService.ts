import { RealtimeChannel } from "@supabase/supabase-js";
import supabase from "../../constants/supabase";
import {
  addNotification,
  removeNotification,
  setConnectionStatus,
  updateNotification,
} from "../slices/notificationSlice";
import { store } from "../store/store";
import { Notification, NotificationPayload } from "../types/notifications";
import {
  PushNotificationPayload,
  pushNotificationService,
} from "./pushNotificationService";

class NotificationService {
  private channel: RealtimeChannel | null = null;
  private userId: string | null = null;

  // Initialize real-time subscription for notifications
  public initialize(userId: string): void {
    if (this.userId === userId && this.channel) {
      return; // Already initialized for this user
    }

    this.cleanup();
    this.userId = userId;

    // Initialize push notifications (disabled: using OneSignal instead of Expo push tokens)
    // pushNotificationService.initialize(userId);

    this.channel = supabase
      .channel("notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `sent_to=eq.${userId}`,
        },
        (payload) => {
          console.log("New notification received:", payload);
          const newNotification = payload.new as Notification;
          store.dispatch(addNotification(newNotification));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `sent_to=eq.${userId}`,
        },
        (payload) => {
          console.log("Notification updated:", payload);
          const updatedNotification = payload.new as Notification;
          store.dispatch(updateNotification(updatedNotification));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "notifications",
          filter: `sent_to=eq.${userId}`,
        },
        (payload) => {
          console.log("Notification deleted:", payload);
          const deletedId = payload.old.id;
          store.dispatch(removeNotification(deletedId));
        }
      )
      .subscribe((status) => {
        console.log("Notification subscription status:", status);
        store.dispatch(setConnectionStatus(status === "SUBSCRIBED"));
      });
  }

  // Cleanup subscription
  public cleanup(): void {
    if (this.channel) {
      supabase.removeChannel(this.channel);
      this.channel = null;
    }
    this.userId = null;
    store.dispatch(setConnectionStatus(false));

    // Cleanup push notifications
    pushNotificationService.cleanup();
  }

  // Create a notification (for testing or manual creation)
  public async createNotification(
    payload: Omit<NotificationPayload, "sent_by" | "sent_to">
  ): Promise<Notification> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      throw new Error("No authenticated user for createNotification");
    }

    const { data, error } = await supabase
      .from("notifications")
      .insert({
        sent_by: user.id,
        sent_to: this.userId,
        title: payload.title,
        body: payload.body,
        data: payload.data ?? {},
        read: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Create a notification with push notification
  public async createNotificationWithPush(
    payload: Omit<NotificationPayload, "sent_by" | "sent_to">,
    pushPayload?: Partial<PushNotificationPayload>
  ): Promise<Notification> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    // Create the database notification
    const notification = await this.createNotification(payload);

    // Send push notification
    if (pushPayload) {
      const pushNotificationPayload: PushNotificationPayload = {
        title: pushPayload.title || payload.title,
        body: pushPayload.body || payload.body,
        data: pushPayload.data || payload.data || {},
        sound: pushPayload.sound !== false,
        badge: pushPayload.badge,
      };

      await pushNotificationService.sendPushNotification(
        this.userId,
        pushNotificationPayload
      );
    }

    return notification;
  }

  // Send push notification to specific users
  public async sendPushNotificationToUsers(
    userIds: string[],
    payload: PushNotificationPayload
  ): Promise<void> {
    await pushNotificationService.sendPushNotificationToUsers(userIds, payload);
  }

  // Send push notification to current user
  public async sendPushNotification(
    payload: PushNotificationPayload
  ): Promise<void> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    await pushNotificationService.sendPushNotification(this.userId, payload);
  }

  // Mark notification as read
  public async markAsRead(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true, updated_at: new Date().toISOString() })
      .eq("id", notificationId);

    if (error) throw error;
  }

  // Mark all notifications as read
  public async markAllAsRead(): Promise<void> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    const { error } = await supabase
      .from("notifications")
      .update({ read: true, updated_at: new Date().toISOString() })
      .eq("sent_to", this.userId)
      .eq("read", false);

    if (error) throw error;
  }

  // Delete notification
  public async deleteNotification(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId);

    if (error) throw error;
  }

  // Fetch notifications
  public async fetchNotifications(limit: number = 50): Promise<Notification[]> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("sent_to", this.userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  // Get unread count
  public async getUnreadCount(): Promise<number> {
    if (!this.userId) {
      throw new Error("Notification service not initialized");
    }

    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("sent_to", this.userId)
      .eq("read", false);

    if (error) throw error;
    return count || 0;
  }

  // Check if service is connected
  public isConnected(): boolean {
    return this.channel !== null;
  }

  // Get current user ID
  public getCurrentUserId(): string | null {
    return this.userId;
  }
}

// Export singleton instance
export const notificationService = new NotificationService();
export default notificationService;
