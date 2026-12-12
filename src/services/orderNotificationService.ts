import { sendOneSignalNotification } from "../../constants/functions";
import supabase from "../../constants/supabase";
import { NotificationType } from "../types/notifications";

export interface OrderNotificationData {
  orderId: string;
  orderNumber: string;
  totalAmount?: number;
  status?: string;
  oldStatus?: string;
  customerId?: string;
  merchantId?: string;
}

class OrderNotificationService {
  // Send notification to merchant when order is created
  public async notifyMerchantNewOrder(
    merchantId: string,
    orderData: OrderNotificationData
  ): Promise<void> {
    try {
      const title = "New Order Received";
      const message = `New order #${orderData.orderNumber} has been placed.`;

      const notificationData = {
        orderId: orderData.orderId,
        orderNumber: orderData.orderNumber,
        totalAmount: orderData.totalAmount,
        customerId: orderData.customerId,
        type: "order_created",
      };

      // Create notification in database
      await this.createNotification(
        merchantId,
        title,
        message,
        notificationData
      );

      // Send push notification via OneSignal
      await sendOneSignalNotification({
        userId: merchantId,
        notification: {
          title,
          body: message,
          data: notificationData,
        },
      });

      console.log(
        "Merchant notification sent for order:",
        orderData.orderNumber
      );
    } catch (error) {
      console.error("Error sending merchant notification:", error);
    }
  }

  public async notifyMerchantOrderCancelled(
    merchantId: string,
    orderData: OrderNotificationData
  ): Promise<void> {
    try {
      const title = "Order Cancelled";
      const message = `Order #${orderData.orderNumber} was cancelled.`;
      const notificationData = {
        orderId: orderData.orderId,
        orderNumber: orderData.orderNumber,
        status: "cancelled",
        customerId: orderData.customerId,
        type: "order_status_update",
      };

      await this.createNotification(
        merchantId,
        title,
        message,
        notificationData
      );
      await sendOneSignalNotification({
        userId: merchantId,
        notification: {
          title,
          body: message,
          data: notificationData,
        },
      });
    } catch (error) {
      console.error("Error sending merchant cancellation notification:", error);
    }
  }

  // Send notification to customer when order status changes
  public async notifyCustomerOrderStatus(
    customerId: string,
    orderData: OrderNotificationData
  ): Promise<void> {
    try {
      const { title, message } = this.getStatusMessage(orderData);

      const notificationData = {
        orderId: orderData.orderId,
        orderNumber: orderData.orderNumber,
        status: orderData.status,
        oldStatus: orderData.oldStatus,
        type: "order_status_update",
      };

      // Create notification in database
      await this.createNotification(
        customerId,
        title,
        message,
        notificationData
      );

      // Send push notification via OneSignal
      await sendOneSignalNotification({
        userId: customerId,
        notification: {
          title,
          body: message,
          data: notificationData,
        },
      });

      console.log(
        "Customer notification sent for order:",
        orderData.orderNumber
      );
    } catch (error) {
      console.error("Error sending customer notification:", error);
    }
  }

  // Get appropriate message based on order status
  private getStatusMessage(orderData: OrderNotificationData): {
    title: string;
    message: string;
  } {
    const { orderNumber, status } = orderData;

    switch (status) {
      case "pending":
        return {
          title: "Order Confirmed",
          message: `Your order #${orderNumber} has been confirmed and is being processed.`,
        };
      case "ongoing":
        return {
          title: "Order Processing",
          message: `Your order #${orderNumber} is now being processed.`,
        };
      case "assigning_delivery":
        return {
          title: "Assigning Delivery",
          message: `We are assigning a delivery person for your order #${orderNumber}.`,
        };
      case "packing":
        return {
          title: "Order Packing",
          message: `Your order #${orderNumber} is being packed and prepared for delivery.`,
        };
      case "picked":
        return {
          title: "Order Picked",
          message: `Your order #${orderNumber} has been picked up and is on its way.`,
        };
      case "in_transit":
        return {
          title: "Order In Transit",
          message: `Your order #${orderNumber} is on its way to you.`,
        };
      case "completed":
        return {
          title: "Order Delivered",
          message: `Your order #${orderNumber} has been successfully delivered!`,
        };
      case "cancelled":
        return {
          title: "Order Cancelled",
          message: `Your order #${orderNumber} has been cancelled.`,
        };
      default:
        return {
          title: "Order Update",
          message: `Your order #${orderNumber} status has been updated to ${status}.`,
        };
    }
  }

  // Create notification in database
  private async createNotification(
    userId: string,
    title: string,
    message: string,
    data: Record<string, any>
  ): Promise<void> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id) throw new Error("No authenticated user");

      const { error } = await supabase.from("notifications").insert({
        sent_by: user.id,
        sent_to: userId,
        title,
        body: message,
        data,
      });

      if (error) {
        console.error("Error creating notification:", error);
        throw error;
      }
    } catch (error) {
      console.error("Error creating notification in database:", error);
    }
  }

  // Send notification to multiple users (for admin notifications)
  public async notifyMultipleUsers(
    userIds: string[],
    title: string,
    message: string,
    data: Record<string, any> = {}
  ): Promise<void> {
    try {
      const promises = userIds.map((userId) =>
        this.createNotification(userId, title, message, {
          ...data,
          type: NotificationType.SYSTEM,
        })
      );

      await Promise.all(promises);

      // Send push notifications via OneSignal
      await Promise.all(
        userIds.map((userId) =>
          sendOneSignalNotification({
            userId,
            notification: {
              title,
              body: message,
              data,
            },
          }).catch((error) => {
            console.error(
              `Failed to send notification to user ${userId}:`,
              error
            );
          })
        )
      );

      console.log("Multiple user notifications sent");
    } catch (error) {
      console.error("Error sending multiple user notifications:", error);
    }
  }

  // Get notification history for a user
  public async getUserNotifications(
    userId: string,
    limit: number = 50
  ): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error fetching user notifications:", error);
      return [];
    }
  }

  // Mark notification as read
  public async markNotificationAsRead(notificationId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", notificationId);

      if (error) throw error;
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  }

  // Get unread notification count
  public async getUnreadCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("read", false);

      if (error) throw error;
      return count || 0;
    } catch (error) {
      console.error("Error getting unread count:", error);
      return 0;
    }
  }
}

// Export singleton instance
export const orderNotificationService = new OrderNotificationService();
export default orderNotificationService;
