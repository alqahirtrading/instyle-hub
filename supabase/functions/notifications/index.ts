// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import * as OneSignal from "https://esm.sh/@onesignal/node-onesignal@1.0.0-beta7";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// Initialize Supabase client
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const supabase = createClient(supabaseUrl, supabaseServiceKey);
// Function to send notification using OneSignal HTTP API (by subscription/player IDs)
async function sendOneSignalNotification(playerIds, notification) {
  const { oneSignalAppId, oneSignalApiKey } = oneSignalCredentials();
  // Log minimal debug for diagnosis (truncate player IDs)
  try {
    const sample = (playerIds || [])
      .slice(0, 3)
      .map((id: string) => `${id}`.slice(0, 8));
    console.log(
      "Sending OneSignal with app:",
      (oneSignalAppId || "").slice(0, 8),
      "players(sample):",
      sample
    );
  } catch {}
  const content = {
    headings: { en: notification.title },
    contents: { en: notification.body },
    data: notification.data || {},
    priority: 10,
  };
  try {
    const result = await postOneSignal(
      "https://api.onesignal.com/notifications",
      `Key ${oneSignalApiKey}`,
      {
        ...content,
        include_subscription_ids: playerIds,
      }
    );
    if (wasDelivered(result)) return result;
  } catch (error) {
    console.error("OneSignal subscription id send failed, trying legacy player ids:", error);
  }
  return await postOneSignal(
    "https://onesignal.com/api/v1/notifications",
    `Basic ${oneSignalApiKey}`,
    {
      ...content,
      include_subscription_ids: playerIds,
      small_icon: "ic_notification",
      large_icon: "ic_launcher",
    }
  );
}

// Function to send notification using OneSignal SDK by external user IDs
const ONE_SIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID");
const ONE_SIGNAL_USER_AUTH_KEY =
  Deno.env.get("USER_AUTH_KEY") || Deno.env.get("ONESIGNAL_USER_AUTH_KEY");
const ONE_SIGNAL_REST_API_KEY =
  Deno.env.get("ONESIGNAL_REST_API_KEY") || Deno.env.get("ONESIGNAL_API_KEY");

const oneSignalSdkReady =
  !!ONE_SIGNAL_APP_ID &&
  !!ONE_SIGNAL_USER_AUTH_KEY &&
  !!ONE_SIGNAL_REST_API_KEY;

let oneSignalApi: OneSignal.DefaultApi | null = null;
if (oneSignalSdkReady) {
  const configuration = OneSignal.createConfiguration({
    userKey: ONE_SIGNAL_USER_AUTH_KEY!,
    appKey: ONE_SIGNAL_REST_API_KEY!,
  });
  oneSignalApi = new OneSignal.DefaultApi(configuration);
}

async function sendOneSignalByExternalIds(
  externalUserIds: string[],
  notification: any
) {
  if (!oneSignalSdkReady || !oneSignalApi) {
    throw new Error(
      "OneSignal SDK not configured. Provide ONESIGNAL_APP_ID, USER_AUTH_KEY (or ONESIGNAL_USER_AUTH_KEY) and ONESIGNAL_REST_API_KEY (or ONESIGNAL_API_KEY)."
    );
  }
  const notif = new OneSignal.Notification();
  notif.app_id = ONE_SIGNAL_APP_ID!;
  // Map your Supabase user IDs (external IDs) that you logged with OneSignal OS.login(userId)
  notif.include_external_user_ids = externalUserIds;
  if (notification?.title) {
    notif.headings = { en: String(notification.title) } as any;
  }
  if (notification?.body) {
    notif.contents = { en: String(notification.body) } as any;
  }
  if (notification?.data) {
    notif.data = notification.data;
  }
  const res = await oneSignalApi.createNotification(notif as any);
  return res as any;
}

function oneSignalCredentials() {
  const oneSignalAppId = Deno.env.get("ONESIGNAL_APP_ID");
  const oneSignalApiKey =
    Deno.env.get("ONESIGNAL_API_KEY") || Deno.env.get("ONESIGNAL_REST_API_KEY");
  if (!oneSignalAppId || !oneSignalApiKey) {
    throw new Error(
      "OneSignal HTTP not configured. Provide ONESIGNAL_APP_ID and ONESIGNAL_API_KEY (or ONESIGNAL_REST_API_KEY)."
    );
  }
  return { oneSignalAppId, oneSignalApiKey };
}

function notificationContent(notification: any) {
  return {
    headings: notification?.title
      ? { en: String(notification.title) }
      : undefined,
    contents: { en: String(notification?.body || "") },
    data: notification?.data || {},
    priority: 10,
  };
}

// OneSignal's create response includes recipients on the legacy API.
// The current API returns an id and delivers asynchronously, so an id
// without a recipients count still counts as accepted.
function wasDelivered(result: any): boolean {
  if (!result || result.errors) return false;
  if (typeof result.recipients === "number") return result.recipients > 0;
  return Boolean(result.id);
}

function deliveredCount(result: any, fallback: number): number {
  if (typeof result?.recipients === "number") return result.recipients;
  return result?.id ? fallback : 0;
}

async function postOneSignal(
  url: string,
  authorization: string,
  payload: Record<string, unknown>
) {
  const { oneSignalAppId } = oneSignalCredentials();
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authorization,
    },
    body: JSON.stringify({
      app_id: oneSignalAppId,
      ...payload,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.errors) {
    const detail = Array.isArray(result?.errors)
      ? result.errors[0]
      : result?.errors || `HTTP ${response.status}`;
    throw new Error(`OneSignal API Error: ${detail}`);
  }
  return result;
}

// Current OneSignal targeting uses external_id aliases. The legacy
// include_external_user_ids field is only used when the current API rejects the call.
async function sendOneSignalByExternalIdsHttp(
  externalUserIds: string[],
  notification: any
) {
  const { oneSignalApiKey } = oneSignalCredentials();
  const content = notificationContent(notification);
  try {
    return await postOneSignal(
      "https://api.onesignal.com/notifications",
      `Key ${oneSignalApiKey}`,
      {
        ...content,
        include_aliases: { external_id: externalUserIds },
        target_channel: "push",
      }
    );
  } catch (error) {
    console.error("OneSignal alias send failed, trying legacy external ids:", error);
    return await postOneSignal(
      "https://onesignal.com/api/v1/notifications",
      `Basic ${oneSignalApiKey}`,
      {
        ...content,
        include_external_user_ids: externalUserIds,
        channel_for_external_user_ids: "push",
        small_icon: "ic_notification",
        large_icon: "ic_launcher",
      }
    );
  }
}

// Resolve OneSignal player IDs for a user from users.onesignal_player_id, fallback to device_tokens
async function getPlayerIdsForUser(userId: string): Promise<string[]> {
  // Prefer users.onesignal_player_id
  const { data: userRow, error: userErr } = await supabase
    .from("users")
    .select("onesignal_player_id")
    .eq("id", userId)
    .not("onesignal_player_id", "is", null)
    .single();

  if (userErr && userErr.code !== "PGRST116") {
    // Ignore not found; log other errors
    console.error("Error fetching users.onesignal_player_id:", userErr);
  }

  const ids: string[] = [];
  if (userRow?.onesignal_player_id) {
    ids.push(userRow.onesignal_player_id as string);
  }

  if (ids.length > 0) return ids;

  // Fallback to device_tokens
  const { data: deviceTokens, error: tokensError } = await supabase
    .from("device_tokens")
    .select("token")
    .eq("user_id", userId)
    .eq("is_active", true);

  if (tokensError) {
    console.error("Error fetching device_tokens:", tokensError);
    throw tokensError;
  }

  const tokenIds = (deviceTokens || [])
    .map((t: { token?: string }) => t.token)
    .filter((t: string | undefined): t is string => !!t);

  return [...new Set(tokenIds)];
}
serve(async (req) => {
  try {
    // Handle CORS
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
        },
      });
    }
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({
          error: "Method not allowed",
        }),
        {
          status: 405,
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
    }
    // Accept actions:
    // - Send push: { action?: "send", userId|externalUserId(s)|playerId(s), notification }
    // - Mark all read: { action: "mark_all_read", userId? }
    // - Clear all: { action: "clear_all", userId? }
    const body = await req.json();
    const {
      action,
      userId,
      externalUserId,
      externalUserIds,
      playerId,
      playerIds,
      notification,
    } = body || {};

    // Helper: get authenticated user from the Authorization header
    const authHeader = req.headers.get("Authorization") || "";
    const authClient = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: authUser },
    } = await authClient.auth.getUser();

    // Handle action: mark all as read
    if (action === "mark_all_read") {
      const targetUserId = (userId as string) || authUser?.id;
      if (!authUser?.id || !targetUserId) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (userId && userId !== authUser.id) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { error } = await supabase
        .from("notifications")
        .update({
          read: true,
          read_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("sent_to", targetUserId)
        .eq("read", false);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // Handle action: clear all notifications for user
    if (action === "clear_all") {
      const targetUserId = (userId as string) || authUser?.id;
      if (!authUser?.id || !targetUserId) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (userId && userId !== authUser.id) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("sent_to", targetUserId);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // Sending push path requires notification payload
    if (!notification) {
      return new Response(
        JSON.stringify({ error: "Missing notification payload" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // 1) Prefer external user IDs path when provided (recommended)
    const externalIds: string[] = [];
    if (typeof externalUserId === "string" && externalUserId)
      externalIds.push(externalUserId);
    if (Array.isArray(externalUserIds))
      externalIds.push(...externalUserIds.filter(Boolean));
    if (typeof userId === "string" && userId) externalIds.push(userId);

    // External ids are the normal path (the app calls OneSignal.login(userId)).
    // A legacy response with recipients: 0 is not a delivery, so we fall
    // through to the subscription id saved on the user.
    if (externalIds.length > 0) {
      try {
        const result = await sendOneSignalByExternalIdsHttp(
          externalIds,
          notification
        );
        if (wasDelivered(result)) {
          const count = deliveredCount(result, externalIds.length);
          console.log("OneSignal notification sent (external IDs):", {
            externalIdsCount: externalIds.length,
            oneSignalId: (result as any)?.id,
            recipients: count,
          });
          return new Response(
            JSON.stringify({
              success: true,
              message: "Notification sent via OneSignal (external IDs)",
              oneSignalId: (result as any)?.id,
              recipients: count,
              tokensCount: count,
              result,
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
              },
            }
          );
        }
        console.log(
          "OneSignal external id send reached 0 recipients, falling back to subscription ids"
        );
      } catch (error) {
        console.error("OneSignal external id send failed:", error);
      }
    }

    // 2) Fallback: resolve subscription/player IDs and send via HTTP API
    let resolvedPlayerIds: string[] = [];
    if (Array.isArray(playerIds) && playerIds.length > 0) {
      resolvedPlayerIds = playerIds.filter(Boolean);
    } else if (typeof playerId === "string" && playerId) {
      resolvedPlayerIds = [playerId];
    } else if (externalIds.length > 0) {
      const lists = await Promise.all(
        externalIds.map((id) => getPlayerIdsForUser(id))
      );
      resolvedPlayerIds = [...new Set(lists.flat())];
    }

    if (!resolvedPlayerIds || resolvedPlayerIds.length === 0) {
      return new Response(
        JSON.stringify({
          error: "No OneSignal targets found (external IDs or player IDs)",
          playerIdsCount: 0,
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    try {
      const result = await sendOneSignalNotification(
        resolvedPlayerIds,
        notification
      );
      if (!wasDelivered(result)) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "OneSignal returned success but 0 recipients",
            oneSignalId: result?.id ?? null,
            tokensCount: 0,
            recipients: 0,
            result,
          }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json",
              "Access-Control-Allow-Origin": "*",
            },
          }
        );
      }
      const count = deliveredCount(result, resolvedPlayerIds.length);
      console.log("OneSignal HTTP notification sent:", {
        playerIdsCount: resolvedPlayerIds.length,
        oneSignalId: result.id,
        recipients: count,
      });
      return new Response(
        JSON.stringify({
          success: true,
          message: "Notification sent successfully via OneSignal (HTTP)",
          oneSignalId: result.id,
          tokensCount: count,
          recipients: count,
          result,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    } catch (error) {
      console.error("OneSignal HTTP Error:", error);
      return new Response(
        JSON.stringify({
          error: "Failed to send notification via OneSignal",
          details: (error as any)?.message,
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  } catch (error) {
    console.error("Error in send-notification function:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }
});
