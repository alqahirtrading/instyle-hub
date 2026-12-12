import React, { useEffect } from "react";
import { AppState } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { notificationService } from "../src/services/notificationService";
import { notificationConsentService } from "../src/services/notificationConsentService";
import { OneSignalSetup } from "../src/services/oneSignalSetup";
import { fetchNotifications } from "../src/slices/notificationSlice";
import { RootState } from "../src/store/store";

interface NotificationProviderProps {
  children: React.ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({
  children,
}) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  const { isConnected } = useSelector(
    (state: RootState) => state.notifications
  );

  useEffect(() => {
    if (user?.id) {
      // Initialize notification service (database notifications work without push permissions)
      notificationService.initialize(user.id);

      // Fetch initial notifications
      dispatch(fetchNotifications(user.id) as any);

      // Initialize OneSignal SDK (without requesting permissions)
      OneSignalSetup.initialize();

      // Only sync OneSignal if user has consented to push notifications
      notificationConsentService.hasUserConsented().then((hasConsented) => {
        if (hasConsented) {
          // User has consented, sync OneSignal subscription
          OneSignalSetup.subscribeAndSync(user.id);
        } else {
          // User hasn't consented yet, don't request permissions
          console.log("[NotificationProvider] User hasn't consented to push notifications yet");
        }
      });
    } else {
      // Cleanup when user logs out
      notificationService.cleanup();
    }

    // Cleanup on unmount
    return () => {
      notificationService.cleanup();
    };
  }, [user?.id, dispatch]);

  // Keep realtime subscription active only while app is foregrounded.
  useEffect(() => {
    if (!user?.id) return;

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        notificationService.initialize(user.id);
      } else {
        notificationService.cleanup();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [user?.id]);

  return <>{children}</>;
};
