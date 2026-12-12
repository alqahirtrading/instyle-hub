import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  createNotification as createNotificationAction,
  deleteNotification as deleteNotificationAction,
  fetchNotifications as fetchNotificationsAction,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../src/slices/notificationSlice";
import { RootState } from "../src/store/store";
import { NotificationPayload } from "../src/types/notifications";

export const useNotifications = (userId?: string) => {
  const dispatch = useDispatch();
  const { notifications, unreadCount, isLoading, error } = useSelector(
    (state: RootState) => state.notifications
  );

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    await dispatch(fetchNotificationsAction(userId) as any);
  }, [dispatch, userId]);

  const markAsRead = useCallback(
    async (notificationId: string) => {
      await dispatch(markNotificationAsRead(notificationId) as any);
    },
    [dispatch]
  );

  const markAllAsRead = useCallback(async () => {
    if (!userId) return;
    await dispatch(markAllNotificationsAsRead(userId) as any);
  }, [dispatch, userId]);

  const deleteAllNotifications = useCallback(async () => {
    if (!userId) return;

    const idsToDelete = notifications
      .filter((notification) => notification.sent_to === userId)
      .map((notification) => notification.id);

    await Promise.all(
      idsToDelete.map((notificationId) =>
        dispatch(deleteNotificationAction(notificationId) as any)
      )
    );
  }, [dispatch, notifications, userId]);

  const deleteNotification = useCallback(
    async (notificationId: string) => {
      await dispatch(deleteNotificationAction(notificationId) as any);
    },
    [dispatch]
  );

  const createNotification = useCallback(
    async (payload: Omit<NotificationPayload, "sent_by" | "sent_to">) => {
      if (!userId) return;

      const action = await dispatch(
        createNotificationAction({
          sent_to: userId,
          title: payload.title,
          body: payload.body,
          data: payload.data ?? {},
        } as NotificationPayload) as any
      );

      if (action?.error) {
        throw new Error(action.error.message || "Failed to create notification");
      }
      return action.payload;
    },
    [dispatch, userId]
  );

  return {
    notifications: userId
      ? notifications.filter((notification) => notification.sent_to === userId)
      : [],
    unreadCount,
    isLoading,
    error,
    subscriptions: [],
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,
    createNotification,
  };
};
