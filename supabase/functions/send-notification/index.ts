import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Initialize Supabase client
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Firebase Admin SDK for sending notifications
import {
  cert,
  getApps,
  initializeApp,
} from "https://esm.sh/firebase-admin@12.0.0/app";
import { getMessaging } from "https://esm.sh/firebase-admin@12.0.0/messaging";

// Initialize Firebase Admin (only once)
if (getApps().length === 0) {
  const serviceAccount = {
    type: "service_account",
    project_id: "instyle-e30b5", // Your Firebase project ID
    private_key_id: Deno.env.get("FIREBASE_PRIVATE_KEY_ID"),
    private_key: Deno.env.get("FIREBASE_PRIVATE_KEY")?.replace(/\\n/g, "\n"),
    client_email: Deno.env.get("FIREBASE_CLIENT_EMAIL"),
    client_id: Deno.env.get("FIREBASE_CLIENT_ID"),
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${Deno.env.get(
      "FIREBASE_CLIENT_EMAIL"
    )}`,
  };

  initializeApp({
    credential: cert(serviceAccount as any),
  });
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
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { userId, notification } = await req.json();

    if (!userId || !notification) {
      return new Response(
        JSON.stringify({ error: "Missing userId or notification" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Get user's FCM tokens from database
    const { data: deviceTokens, error: tokensError } = await supabase
      .from("device_tokens")
      .select("token, platform")
      .eq("user_id", userId)
      .eq("is_active", true);

    if (tokensError) {
      console.error("Error fetching tokens:", tokensError);
      return new Response(JSON.stringify({ error: "Failed to fetch tokens" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!deviceTokens || deviceTokens.length === 0) {
      return new Response(
        JSON.stringify({
          error: "No active device tokens found for user",
          tokensCount: 0,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Prepare the message
    const message = {
      notification: {
        title: notification.title,
        body: notification.body,
      },
      data: notification.data || {},
      tokens: deviceTokens.map((token) => token.token),
    };

    // Send the notification using Firebase Admin SDK
    const messaging = getMessaging();
    const response = await messaging.sendMulticast(message);

    console.log("Notification sent:", {
      successCount: response.successCount,
      failureCount: response.failureCount,
      userId,
      tokensCount: deviceTokens.length,
    });

    // Return success response
    return new Response(
      JSON.stringify({
        success: true,
        message: "Notification sent successfully",
        successCount: response.successCount,
        failureCount: response.failureCount,
        tokensCount: deviceTokens.length,
        response: response.responses,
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
    console.error("Error in send-notification function:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});
