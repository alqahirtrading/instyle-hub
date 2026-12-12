import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Environment variables (configure in Supabase secrets before deploy)
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID");
const ONESIGNAL_API_KEY = Deno.env.get("ONESIGNAL_API_KEY");

// Supabase admin client
const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

type NotificationPayload = {
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      ...headers,
    },
  });
}

async function sendOneSignalNotification(
  playerIds: string[],
  notification: NotificationPayload
) {
  if (!ONESIGNAL_APP_ID || !ONESIGNAL_API_KEY) {
    throw new Error("Missing ONESIGNAL_APP_ID or ONESIGNAL_API_KEY");
  }

  const res = await fetch("https://onesignal.com/api/v1/notifications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${ONESIGNAL_API_KEY}`,
    },
    body: JSON.stringify({
      app_id: ONESIGNAL_APP_ID,
      include_player_ids: playerIds,
      headings: { en: notification.title },
      contents: { en: notification.body },
      data: notification.data || {},
      priority: 10,
      small_icon: "ic_notification",
      large_icon: "ic_launcher",
    }),
  });

  const status = res.status;
  const text = await res.text();
  let body: any = {};
  try {
    body = JSON.parse(text);
  } catch {
    // non-JSON error body
  }

  if (!res.ok || body?.errors) {
    console.error("OneSignal API Error:", { status, body: text });
    throw new Error(body?.errors?.[0] || `OneSignal HTTP ${status}`);
  }

  if (
    !body?.id ||
    typeof body?.recipients !== "number" ||
    body?.recipients < 1
  ) {
    console.error("OneSignal no recipients or missing id:", {
      status,
      body: text,
    });
    throw new Error("No recipients delivered by OneSignal");
  }

  return body; // includes id, recipients, etc.
}

async function getPlayerStatus(playerId: string) {
  if (!ONESIGNAL_APP_ID || !ONESIGNAL_API_KEY) {
    throw new Error("Missing ONESIGNAL_APP_ID or ONESIGNAL_API_KEY");
  }
  const url = `https://onesignal.com/api/v1/players/${encodeURIComponent(
    playerId
  )}?app_id=${encodeURIComponent(ONESIGNAL_APP_ID)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Basic ${ONESIGNAL_API_KEY}`,
    },
  });
  const status = res.status;
  const text = await res.text();
  let body: any = {};
  try {
    body = JSON.parse(text);
  } catch {}

  if (!res.ok) {
    return {
      ok: false,
      subscribed: false,
      reason: `HTTP ${status}`,
      raw: text,
    };
  }

  if (body?.errors) {
    return {
      ok: false,
      subscribed: false,
      reason: String(body.errors?.[0] || "errors"),
      raw: text,
    };
  }

  // Heuristic subscription check
  const notificationTypes = body?.notification_types; // -2 often means unsubscribed
  const hasPushToken = Boolean(body?.identifier) || Boolean(body?.device_os);
  const subscribed = notificationTypes !== -2 && hasPushToken;
  return { ok: true, subscribed, body };
}

serve(async (req) => {
  try {
    // CORS preflight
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
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const { userId, playerIds, notification } = await req.json();

    if (
      (!userId &&
        (!playerIds || !Array.isArray(playerIds) || playerIds.length === 0)) ||
      !notification
    ) {
      return jsonResponse(
        { error: "Missing userId or playerIds, or notification" },
        400
      );
    }

    // Determine target recipients
    let targetPlayerIds: string[] = [];
    if (Array.isArray(playerIds) && playerIds.length > 0) {
      targetPlayerIds = playerIds
        .filter((p) => typeof p === "string")
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
    } else {
      const { data: deviceTokens, error: tokensError } = await supabase
        .from("device_tokens")
        .select("token, platform")
        .eq("user_id", userId)
        .eq("is_active", true);

      if (tokensError) {
        console.error("Error fetching tokens:", tokensError);
        return jsonResponse({ error: "Failed to fetch tokens" }, 500);
      }

      if (!deviceTokens || deviceTokens.length === 0) {
        return jsonResponse(
          { error: "No active device tokens found for user", tokensCount: 0 },
          404
        );
      }

      targetPlayerIds = deviceTokens
        .map((t: { token: string }) => t.token)
        .filter((t) => typeof t === "string" && t.trim().length > 0);
    }

    if (targetPlayerIds.length === 0) {
      return jsonResponse({ error: "No valid playerIds to send" }, 400);
    }

    try {
      // Pre-validate player subscription state
      const checks = await Promise.all(
        targetPlayerIds.map(async (pid) => ({
          pid,
          status: await getPlayerStatus(pid),
        }))
      );
      const deliverableIds = checks
        .filter((c) => c.status.ok && c.status.subscribed)
        .map((c) => c.pid);
      const rejected = checks.filter(
        (c) => !c.status.ok || !c.status.subscribed
      );

      if (deliverableIds.length === 0) {
        return jsonResponse(
          {
            error: "All included players are not subscribed",
            details: rejected.map((r) => ({
              playerId: r.pid,
              reason: r.status.reason || "unsubscribed",
            })),
          },
          400
        );
      }

      const result = await sendOneSignalNotification(
        deliverableIds,
        notification as NotificationPayload
      );
      console.log("OneSignal notification sent:", {
        userId,
        playerIdsCount: deliverableIds.length,
        oneSignalId: result.id,
        recipients: result.recipients,
      });

      return jsonResponse({
        success: true,
        message: "Notification sent successfully via OneSignal",
        oneSignalId: result.id,
        tokensCount: deliverableIds.length,
        recipients: result.recipients,
        result,
      });
    } catch (error: any) {
      console.error("OneSignal Error:", error);
      return jsonResponse(
        {
          error: "Failed to send notification via OneSignal",
          details: String(error?.message || error),
        },
        502
      );
    }
  } catch (error: any) {
    console.error("Error in notifications function:", error);
    return jsonResponse(
      {
        error: "Internal server error",
        details: String(error?.message || error),
      },
      500
    );
  }
});
