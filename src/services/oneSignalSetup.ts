import { Platform } from "react-native";
import * as OneSignalModule from "react-native-onesignal";
import supabase from "../../constants/supabase";
const OS: any =
  (OneSignalModule as any)?.OneSignal ??
  (OneSignalModule as any)?.default?.OneSignal ??
  (OneSignalModule as any)?.default ??
  (OneSignalModule as any);

export const OneSignalSetup = {
  initialize: async () => {
    OS?.initialize?.("e84d86f5-8228-4343-82a3-efa01d154334");
    // Optional: increase log level for debugging during development
    // @ts-ignore
    if (__DEV__) {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      OS?.Debug?.setLogLevel?.(6);
    }
    try {
      console.log("[OneSignal] Initializing SDK (without requesting permissions)...");
      // Removed automatic permission requests - permissions must be requested with user consent
      // Observe push subscription changes for diagnostics
      OS?.User?.pushSubscription?.addEventListener?.("change", async () => {
        try {
          const id = await OS?.User?.pushSubscription?.getId?.();
          const opted = await OS?.User?.pushSubscription?.getOptedIn?.();
          console.log(
            "[OneSignal] pushSubscription change → id:",
            id,
            "optedIn:",
            opted
          );
        } catch (err) {
          console.log(
            "[OneSignal] pushSubscription change handler error:",
            err
          );
        }
      });
    } catch (err) {
      console.log("[OneSignal] initialize error:", err);
    }
    OS?.User?.addTag?.("platform", Platform.OS);
  },
  getPlayerId: async (): Promise<string | null> => {
    try {
      const id = await OS?.User?.pushSubscription?.getId?.();
      return id ?? null;
    } catch (e) {
      return null;
    }
  },
  waitForPlayerId: async (
    timeoutMs: number = 20000
  ): Promise<string | null> => {
    const start = Date.now();
    let lastId: string | null = null;
    while (Date.now() - start < timeoutMs) {
      try {
        const id = await OS?.User?.pushSubscription?.getId?.();
        if (id) return id;
        lastId = id ?? null;
      } catch {
        // ignore transient failures
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return lastId;
  },
  upsertPlayerId: async (userId: string) => {
    try {
      const playerId =
        (await OS?.User?.pushSubscription?.getId?.()) ||
        (await OneSignalSetup.waitForPlayerId());
      if (!playerId) return;
      await supabase.from("device_tokens").upsert(
        {
          user_id: userId,
          token: playerId,
          platform: Platform.OS,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,token" }
      );
    } catch (e) {
      // ignore
    }
  },
  subscribeAndSync: async (userId: string, attempt = 0) => {
    try {
      // Ensure we have an authenticated Supabase session (RLS requires it)
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        console.log(
          "[OneSignal] subscribeAndSync: No Supabase session; skipping save"
        );
        return;
      }
      // Removed automatic permission requests - permissions must be requested with user consent
      // This method will only sync existing subscription if permissions are already granted

      // Login to OneSignal user-level identity for better targeting
      if (userId && OS?.login) {
        try {
          await OS.login(userId);
        } catch {}
      }

      // Fetch subscription id(s) and token
      const pushSubIdNow = await OS?.User?.pushSubscription?.getId?.();
      const waitedId = await OneSignalSetup.waitForPlayerId();
      const oneSignalId = await OS?.User?.getOnesignalId?.();
      // Only store subscription id (player/subscription id). Do NOT store OneSignal user id.
      const playerId = pushSubIdNow || waitedId || null;
      const pushToken = await OS?.User?.pushSubscription?.getToken?.();
      console.log(
        "[OneSignal] subscribeAndSync: IDs",
        JSON.stringify({
          pushSubIdNow,
          waitedId,
          oneSignalId,
          playerId,
          pushToken,
        })
      );

      // Upsert device token row
      if (playerId) {
        await supabase.from("device_tokens").upsert(
          {
            user_id: userId,
            token: playerId,
            platform: Platform.OS,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,token" }
        );
      }

      // Update users table with OneSignal player id and FCM/APNs token
      const update: Record<string, any> = {};
      if (playerId) {
        update.onesignal_player_id = playerId;
        update.onesignal_player_id_updated_at = new Date().toISOString();
      }
      if (pushToken) {
        update.fcm_token = pushToken;
        update.fcm_token_updated_at = new Date().toISOString();
      }
      if (Object.keys(update).length > 0) {
        const { error } = await supabase
          .from("users")
          .update(update)
          .eq("id", userId)
          .select("id")
          .single();
        if (error) {
          console.log(
            "[OneSignal] subscribeAndSync: users update error",
            error
          );
        } else {
          console.log(
            "[OneSignal] subscribeAndSync: users updated",
            Object.keys(update)
          );
        }
      } else {
        console.log(
          "[OneSignal] subscribeAndSync: nothing to update (no playerId/token yet)"
        );
        // A few retries cover a subscription id that arrives after login.
        // Stop after that so a device without push permission does not loop forever.
        if (attempt < 3) {
          setTimeout(() => {
            OneSignalSetup.subscribeAndSync(userId, attempt + 1);
          }, 5000);
        }
      }
    } catch (e) {
      // best-effort; avoid throwing in auth flows
      console.log("[OneSignal] subscribeAndSync error", e);
    }
  },
  /**
   * Request permissions and opt in with user consent
   * This should only be called after user has explicitly consented
   */
  requestPermissionsWithConsent: async (userId: string): Promise<boolean> => {
    try {
      // Ensure we have an authenticated Supabase session (RLS requires it)
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        console.log(
          "[OneSignal] requestPermissionsWithConsent: No Supabase session; skipping"
        );
        return false;
      }

      // Request permission and opt in
      if (OS?.Notifications?.requestPermission) {
        await OS.Notifications.requestPermission(true);
      }
      if (OS?.User?.pushSubscription?.optIn) {
        await OS.User.pushSubscription.optIn();
        console.log("[OneSignal] User opted in with consent");
      }

      // Login to OneSignal user-level identity for better targeting
      if (userId && OS?.login) {
        try {
          await OS.login(userId);
        } catch {}
      }

      // Fetch subscription id(s) and token
      const pushSubIdNow = await OS?.User?.pushSubscription?.getId?.();
      const waitedId = await OneSignalSetup.waitForPlayerId();
      const oneSignalId = await OS?.User?.getOnesignalId?.();
      const playerId = pushSubIdNow || waitedId || null;
      const pushToken = await OS?.User?.pushSubscription?.getToken?.();

      // Upsert device token row
      if (playerId) {
        await supabase.from("device_tokens").upsert(
          {
            user_id: userId,
            token: playerId,
            platform: Platform.OS,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,token" }
        );
      }

      // Update users table with OneSignal player id and FCM/APNs token
      const update: Record<string, any> = {};
      if (playerId) {
        update.onesignal_player_id = playerId;
        update.onesignal_player_id_updated_at = new Date().toISOString();
      }
      if (pushToken) {
        update.fcm_token = pushToken;
        update.fcm_token_updated_at = new Date().toISOString();
      }
      if (Object.keys(update).length > 0) {
        await supabase
          .from("users")
          .update(update)
          .eq("id", userId)
          .select("id")
          .single();
      }

      return true;
    } catch (e) {
      console.log("[OneSignal] requestPermissionsWithConsent error", e);
      return false;
    }
  },
  /**
   * Opt out from push notifications
   */
  optOut: async (userId: string): Promise<void> => {
    try {
      if (OS?.User?.pushSubscription?.optOut) {
        await OS.User.pushSubscription.optOut();
        console.log("[OneSignal] User opted out");
      }
      // Optionally remove device tokens from database
      // This is handled by the notification service
    } catch (e) {
      console.log("[OneSignal] optOut error", e);
    }
  },
};
