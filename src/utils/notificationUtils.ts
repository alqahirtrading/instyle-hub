import { notificationService } from "../services/notificationService";
import { PushNotificationPayload } from "../services/pushNotificationService";
import { NotificationType } from "../types/notifications";

export class NotificationUtils {
  // Create order-related notifications
  static async createOrderNotification(
    userId: string,
    orderId: string,
    type:
      | NotificationType.ORDER_UPDATE
      | NotificationType.ORDER_DELIVERED
      | NotificationType.ORDER_SHIPPED
      | NotificationType.ORDER_CANCELLED,
    additionalData?: Record<string, any>
  ) {
    const messages = {
      [NotificationType.ORDER_UPDATE]: "Your order has been updated",
      [NotificationType.ORDER_DELIVERED]: "Your order has been delivered!",
      [NotificationType.ORDER_SHIPPED]: "Your order has been shipped",
      [NotificationType.ORDER_CANCELLED]: "Your order has been cancelled",
    };

    const titles = {
      [NotificationType.ORDER_UPDATE]: "Order Update",
      [NotificationType.ORDER_DELIVERED]: "Order Delivered",
      [NotificationType.ORDER_SHIPPED]: "Order Shipped",
      [NotificationType.ORDER_CANCELLED]: "Order Cancelled",
    };

    return await notificationService.createNotification({
      title: titles[type],
      message: messages[type],
      type,
      data: {
        orderId,
        ...additionalData,
      },
    });
  }

  // Create order-related notifications with push notification
  static async createOrderNotificationWithPush(
    userId: string,
    orderId: string,
    type:
      | NotificationType.ORDER_UPDATE
      | NotificationType.ORDER_DELIVERED
      | NotificationType.ORDER_SHIPPED
      | NotificationType.ORDER_CANCELLED,
    additionalData?: Record<string, any>,
    pushPayload?: Partial<PushNotificationPayload>
  ) {
    const messages = {
      [NotificationType.ORDER_UPDATE]: "Your order has been updated",
      [NotificationType.ORDER_DELIVERED]: "Your order has been delivered!",
      [NotificationType.ORDER_SHIPPED]: "Your order has been shipped",
      [NotificationType.ORDER_CANCELLED]: "Your order has been cancelled",
    };

    const titles = {
      [NotificationType.ORDER_UPDATE]: "Order Update",
      [NotificationType.ORDER_DELIVERED]: "Order Delivered",
      [NotificationType.ORDER_SHIPPED]: "Order Shipped",
      [NotificationType.ORDER_CANCELLED]: "Order Cancelled",
    };

    const notificationPayload = {
      title: titles[type],
      message: messages[type],
      type,
      data: {
        orderId,
        ...additionalData,
      },
    };

    // Set default push notification payload if not provided
    const defaultPushPayload: Partial<PushNotificationPayload> = {
      title: titles[type],
      body: messages[type],
      data: {
        orderId,
        type,
        ...additionalData,
      },
      sound: true,
    };

    return await notificationService.createNotificationWithPush(
      notificationPayload,
      pushPayload || defaultPushPayload
    );
  }

  // Create payment-related notifications
  static async createPaymentNotification(
    userId: string,
    orderId: string,
    type: NotificationType.PAYMENT_SUCCESS | NotificationType.PAYMENT_FAILED,
    amount?: number
  ) {
    const messages = {
      [NotificationType.PAYMENT_SUCCESS]: `Payment of $${
        amount?.toFixed(2) || "0.00"
      } was successful`,
      [NotificationType.PAYMENT_FAILED]: "Payment failed. Please try again.",
    };

    const titles = {
      [NotificationType.PAYMENT_SUCCESS]: "Payment Successful",
      [NotificationType.PAYMENT_FAILED]: "Payment Failed",
    };

    return await notificationService.createNotification({
      title: titles[type],
      message: messages[type],
      type,
      data: {
        orderId,
        amount,
      },
    });
  }

  // Create payment-related notifications with push notification
  static async createPaymentNotificationWithPush(
    userId: string,
    orderId: string,
    type: NotificationType.PAYMENT_SUCCESS | NotificationType.PAYMENT_FAILED,
    amount?: number,
    pushPayload?: Partial<PushNotificationPayload>
  ) {
    const messages = {
      [NotificationType.PAYMENT_SUCCESS]: `Payment of $${
        amount?.toFixed(2) || "0.00"
      } was successful`,
      [NotificationType.PAYMENT_FAILED]: "Payment failed. Please try again.",
    };

    const titles = {
      [NotificationType.PAYMENT_SUCCESS]: "Payment Successful",
      [NotificationType.PAYMENT_FAILED]: "Payment Failed",
    };

    const notificationPayload = {
      title: titles[type],
      message: messages[type],
      type,
      data: {
        orderId,
        amount,
      },
    };

    const defaultPushPayload: Partial<PushNotificationPayload> = {
      title: titles[type],
      body: messages[type],
      data: {
        orderId,
        type,
        amount,
      },
      sound: true,
    };

    return await notificationService.createNotificationWithPush(
      notificationPayload,
      pushPayload || defaultPushPayload
    );
  }

  // Create product-related notifications
  static async createProductNotification(
    userId: string,
    productId: string,
    type:
      | NotificationType.PRODUCT_UPDATE
      | NotificationType.PRICE_DROP
      | NotificationType.STOCK_LOW,
    additionalData?: Record<string, any>
  ) {
    const messages = {
      [NotificationType.PRODUCT_UPDATE]: "A product you saved has been updated",
      [NotificationType.PRICE_DROP]: "Price dropped on a product you saved!",
      [NotificationType.STOCK_LOW]: "Low stock alert for a product you saved",
    };

    const titles = {
      [NotificationType.PRODUCT_UPDATE]: "Product Updated",
      [NotificationType.PRICE_DROP]: "Price Drop Alert",
      [NotificationType.STOCK_LOW]: "Low Stock Alert",
    };

    return await notificationService.createNotification({
      title: titles[type],
      message: messages[type],
      type,
      data: {
        productId,
        ...additionalData,
      },
    });
  }

  // Create review request notification
  static async createReviewRequestNotification(
    userId: string,
    orderId: string,
    productId: string,
    productName?: string
  ) {
    return await notificationService.createNotification({
      title: "Leave a Review",
      message: `How was your experience with ${productName || "this product"}?`,
      type: NotificationType.REVIEW_REQUEST,
      data: {
        orderId,
        productId,
        productName,
      },
    });
  }

  // Create promotion notification
  static async createPromotionNotification(
    userId: string,
    title: string,
    message: string,
    promotionData?: Record<string, any>
  ) {
    return await notificationService.createNotification({
      title,
      message,
      type: NotificationType.PROMOTION,
      data: promotionData,
    });
  }

  // Create general notification
  static async createGeneralNotification(
    userId: string,
    title: string,
    message: string,
    data?: Record<string, any>
  ) {
    return await notificationService.createNotification({
      title,
      message,
      type: NotificationType.GENERAL,
      data,
    });
  }

  // Create system notification
  static async createSystemNotification(
    userId: string,
    title: string,
    message: string,
    data?: Record<string, any>
  ) {
    return await notificationService.createNotification({
      title,
      message,
      type: NotificationType.SYSTEM,
      data,
    });
  }

  // Send push notification to multiple users
  static async sendPushNotificationToUsers(
    userIds: string[],
    title: string,
    body: string,
    data?: Record<string, any>
  ) {
    const pushPayload: PushNotificationPayload = {
      title,
      body,
      data: data || {},
      sound: true,
    };

    await notificationService.sendPushNotificationToUsers(userIds, pushPayload);
  }

  // Send push notification to all users (admin function)
  static async sendPushNotificationToAllUsers(
    title: string,
    body: string,
    data?: Record<string, any>
  ) {
    // This would typically require a database query to get all user IDs
    // For now, we'll leave this as a placeholder
    console.log("Send to all users functionality needs to be implemented");
  }
}
