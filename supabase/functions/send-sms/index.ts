/**
 * Supabase Auth Send SMS Hook → MSG91 Flow API
 *
 * Receives signed webhook from Supabase Auth with { user.phone, sms.otp },
 * verifies Standard Webhooks signature, then delivers OTP via MSG91.
 *
 * Deploy with JWT verification disabled:
 *   npx supabase functions deploy send-sms --no-verify-jwt --project-ref qtblgcipsbemiichpvjq
 *
 * Required secrets:
 *   SEND_SMS_HOOK_SECRET  – from Auth → Hooks → Send SMS (v1,whsec_...)
 *   MSG91_AUTH_KEY        – MSG91 Authkey
 *   MSG91_FLOW_ID         – MSG91 Flow / template flow id
 *   MSG91_SENDER_ID       – approved 6-char sender id
 *   MSG91_OTP_VAR         – flow variable name for OTP (default: OTP)
 */

import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const MSG91_FLOW_URL = "https://control.msg91.com/api/v5/flow/";

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function hookError(httpCode: number, message: string, status = 500): Response {
  return jsonResponse(
    {
      error: {
        http_code: httpCode,
        message,
      },
    },
    status,
  );
}

/** E.164 (+9198...) → MSG91 international digits (9198...) */
function toMsg91Mobile(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type, webhook-id, webhook-timestamp, webhook-signature",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }

  if (req.method !== "POST") {
    return hookError(405, "Method not allowed", 405);
  }

  const hookSecretRaw = Deno.env.get("SEND_SMS_HOOK_SECRET");
  const authKey = Deno.env.get("MSG91_AUTH_KEY");
  const flowId = Deno.env.get("MSG91_FLOW_ID");
  const senderId = Deno.env.get("MSG91_SENDER_ID");
  // MSG91 template uses ##OTP## → recipient key must be "OTP" (no hashes).
  const otpVar = (Deno.env.get("MSG91_OTP_VAR") || "OTP")
    .trim()
    .replace(/^#+|#+$/g, "") || "OTP";

  if (!hookSecretRaw) {
    console.error("SEND_SMS_HOOK_SECRET is not set");
    return hookError(500, "SMS hook secret is not configured");
  }
  if (!authKey || !flowId || !senderId) {
    console.error("MSG91 secrets missing", {
      hasAuthKey: Boolean(authKey),
      hasFlowId: Boolean(flowId),
      hasSenderId: Boolean(senderId),
    });
    return hookError(500, "MSG91 credentials are not configured");
  }

  const payload = await req.text();
  const headers = Object.fromEntries(req.headers);
  const base64Secret = hookSecretRaw.replace(/^v1,whsec_/, "");

  let user: { phone?: string };
  let sms: { otp?: string };

  try {
    const wh = new Webhook(base64Secret);
    const verified = wh.verify(payload, headers) as {
      user: { phone?: string };
      sms: { otp?: string };
    };
    user = verified.user;
    sms = verified.sms;
  } catch (error) {
    console.error("Webhook verification failed:", error);
    return hookError(401, "Invalid webhook signature", 401);
  }

  const phone = user?.phone;
  const otp = String(sms?.otp ?? "").trim();

  if (!phone || !otp) {
    console.error("Missing phone or OTP in hook payload", {
      hasPhone: Boolean(phone),
      otpLength: otp.length,
    });
    return hookError(400, "Missing phone or OTP in hook payload", 400);
  }

  const mobile = toMsg91Mobile(phone);
  if (!mobile) {
    return hookError(400, "Invalid phone number", 400);
  }

  // Always send OTP under the configured key and common aliases so ##OTP## fills.
  const recipient: Record<string, string> = {
    mobiles: mobile,
    [otpVar]: otp,
    OTP: otp,
    otp: otp,
  };

  const body = {
    flow_id: flowId,
    sender: senderId,
    recipients: [recipient],
  };

  console.log("Sending MSG91 Flow SMS", {
    mobile,
    flowId,
    senderId,
    otpVar,
    otpLength: otp.length,
  });

  try {
    const msg91Response = await fetch(MSG91_FLOW_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify(body),
    });

    const resultText = await msg91Response.text();
    let result: { type?: string; message?: string } = {};
    try {
      result = JSON.parse(resultText);
    } catch {
      result = { message: resultText };
    }

    if (!msg91Response.ok || result.type === "error") {
      console.error("MSG91 Flow API error:", {
        status: msg91Response.status,
        result,
        mobile,
      });
      return hookError(
        msg91Response.status || 502,
        `Failed to send SMS via MSG91: ${result.message || resultText}`,
        502,
      );
    }

    console.log("MSG91 SMS queued", {
      mobile,
      type: result.type,
      message: result.message,
    });

    // Auth Hook success: empty 200 body
    return jsonResponse({});
  } catch (error) {
    console.error("MSG91 request failed:", error);
    return hookError(
      500,
      `Failed to send SMS: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
});
