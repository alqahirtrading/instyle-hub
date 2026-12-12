import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useSelector } from "react-redux";
import { notificationService } from "../src/services/notificationService";
import { pushNotificationService } from "../src/services/pushNotificationService";
import { RootState } from "../src/store/store";
import { NotificationType } from "../src/types/notifications";

interface NotificationHandlerProps {
  children: React.ReactNode;
}

export const NotificationHandler: React.FC<NotificationHandlerProps> = ({
  children,
}) => {
  const router = useRouter();
  const appState = useRef(AppState.currentState);
  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (!user?.id) return;

    // Handle notification received while app is in foreground
    const handleNotificationReceived = (
      notification: Notifications.Notification
    ) => {
      console.log("Notification received in foreground:", notification);

      // You can show a custom in-app notification here
      // For now, we'll just log it
    };

    // Handle user interaction with notifications
    const handleNotificationResponse = (
      response: Notifications.NotificationResponse
    ) => {
      console.log("Notification response:", response);

      const data = response.notification.request.content.data;
      const notificationType = data?.type as NotificationType;

      // Navigate based on notification type and data
      if (data?.orderId) {
        router.push("/myOrders");
      } else if (data?.productId) {
        router.push(`/productDetail?id=${data.productId}`);
      } else if (notificationType === NotificationType.PROMOTION) {
        router.push("/");
      } else {
        // Default to notifications screen
        router.push("/NotificationScreen");
      }
    };

    // Set up notification listeners
    pushNotificationService.setupNotificationListeners(
      handleNotificationReceived,
      handleNotificationResponse
    );

    // Handle app state changes
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        console.log("App has come to the foreground!");
        // Refresh notifications when app comes to foreground
        notificationService.fetchNotifications();
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );

    // Cleanup
    return () => {
      subscription?.remove();
      pushNotificationService.removeNotificationListeners();
    };
  }, [user?.id, router]);

  return <>{children}</>;
};
