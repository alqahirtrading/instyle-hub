import { SupabaseKey, SupabaseUrl } from "../../constants/ApiUtills";
import supabase from "../../constants/supabase";

export interface TestNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
}

export interface SendTestNotificationParams {
  externalUserId: string;
  notification: TestNotificationPayload;
}

export interface SendTestNotificationResponse {
  success: boolean;
  message: string;
  oneSignalId?: string;
  recipients?: number;
  tokensCount?: number;
  result?: any;
}

export interface SendTestNotificationError {
  message: string;
  type: "network" | "no_session" | "api_error" | "no_recipients" | "unknown";
}

/**
 * Sends a test notification to an admin user via Supabase Edge Function
 * Uses the current session's access token for authentication
 * 
 * @param params - Notification parameters including admin UUID and notification content
 * @returns Promise resolving to the response or throwing an error
 */
export async function sendTestNotificationToAdmin(
  params: SendTestNotificationParams
): Promise<SendTestNotificationResponse> {
  console.log("[testNotificationService] Starting sendTestNotificationToAdmin");
  console.log("[testNotificationService] Params:", {
    externalUserId: params.externalUserId,
    title: params.notification.title,
    body: params.notification.body,
  });

  try {
    // Get current session to retrieve access token
    console.log("[testNotificationService] Getting session...");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

    if (sessionError || !sessionData?.session) {
      console.error("[testNotificationService] No session found:", sessionError);
      const error: SendTestNotificationError = {
        message: "Please log in to send notifications.",
        type: "no_session",
      };
      throw error;
    }

    const accessToken = sessionData.session.access_token;
    console.log("[testNotificationService] Session found, access token length:", accessToken?.length || 0);

    // Prepare request
    const url = `${SupabaseUrl}/functions/v1/notifications`;
    const requestBody = {
      externalUserId: params.externalUserId,
      notification: {
        title: params.notification.title,
        body: params.notification.body,
        data: {
          type: "test_notification",
          source: "mobile_app",
          timestamp: new Date().toISOString(),
          ...params.notification.data,
        },
      },
    };

    console.log("[testNotificationService] Sending request to:", url);
    console.log("[testNotificationService] Request body:", JSON.stringify(requestBody, null, 2));

    // Make authenticated request
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: SupabaseKey,
        },
        body: JSON.stringify(requestBody),
      });
      console.log("[testNotificationService] Response status:", response.status, response.statusText);
    } catch (fetchError) {
      console.error("[testNotificationService] Fetch error:", fetchError);
      // Network error
      const error: SendTestNotificationError = {
        message: "Network error. Please check your connection.",
        type: "network",
      };
      throw error;
    }

    // Parse response
    let responseData: any;
    try {
      const responseText = await response.text();
      console.log("[testNotificationService] Response text:", responseText);
      responseData = JSON.parse(responseText);
      console.log("[testNotificationService] Parsed response data:", responseData);
    } catch (parseError) {
      console.error("[testNotificationService] Parse error:", parseError);
      // If response is not JSON, create error from status
      const error: SendTestNotificationError = {
        message: `HTTP ${response.status}: ${response.statusText}`,
        type: "api_error",
      };
      throw error;
    }

    // Check if request was successful
    if (!response.ok) {
      const errorMessage = responseData?.error || responseData?.message || `HTTP ${response.status}`;
      console.error("[testNotificationService] Request failed:", errorMessage);
      
      // Check for specific error cases
      if (response.status === 404 || errorMessage.includes("not found") || errorMessage.includes("No recipients")) {
        const error: SendTestNotificationError = {
          message: "Admin user not registered with OneSignal. Make sure admin panel is open and logged in.",
          type: "no_recipients",
        };
        throw error;
      }

      const error: SendTestNotificationError = {
        message: errorMessage,
        type: "api_error",
      };
      throw error;
    }

    // Check for OneSignal errors in the result (even if HTTP status is 200)
    const oneSignalErrors = responseData?.result?.errors;
    if (Array.isArray(oneSignalErrors) && oneSignalErrors.length > 0) {
      console.warn("[testNotificationService] OneSignal errors found:", oneSignalErrors);
      
      // Check if all players are not subscribed
      if (oneSignalErrors.some((err: string) => 
        err.includes("not subscribed") || 
        err.includes("All included players are not subscribed")
      )) {
        const error: SendTestNotificationError = {
          message: "Admin user not registered with OneSignal. Make sure admin panel is open and logged in.",
          type: "no_recipients",
        };
        throw error;
      }
      
      // Other OneSignal errors
      const error: SendTestNotificationError = {
        message: oneSignalErrors.join(", ") || "OneSignal returned errors",
        type: "api_error",
      };
      throw error;
    }

    // Check if no recipients received the notification
    // Note: recipients might be undefined if using external IDs and OneSignal doesn't return it
    const recipients = responseData.recipients;
    const tokensCount = responseData.tokensCount;
    
    if (recipients === 0 || tokensCount === 0) {
      console.warn("[testNotificationService] No recipients found:", responseData);
      const error: SendTestNotificationError = {
        message: "Admin user not registered with OneSignal. Make sure admin panel is open and logged in.",
        type: "no_recipients",
      };
      throw error;
    }

    // If recipients/tokensCount are undefined but no errors, it might still be successful
    // (OneSignal HTTP external IDs API might not return these fields)
    if (recipients === undefined && tokensCount === undefined && !oneSignalErrors) {
      console.log("[testNotificationService] Success (no recipient count returned, but no errors)");
      return {
        success: true,
        message: responseData.message || "Notification sent successfully!",
        oneSignalId: responseData.oneSignalId,
        recipients: 1, // Assume 1 if not provided
        tokensCount: 1, // Assume 1 if not provided
        result: responseData.result,
      };
    }

    // Success response with recipient counts
    console.log("[testNotificationService] Success! Recipients:", recipients, "Tokens:", tokensCount);
    return {
      success: true,
      message: responseData.message || "Notification sent successfully!",
      oneSignalId: responseData.oneSignalId,
      recipients: recipients,
      tokensCount: tokensCount,
      result: responseData.result,
    };
  } catch (error) {
    console.error("[testNotificationService] Caught error:", error);
    
    // Re-throw if it's already a SendTestNotificationError
    if (error && typeof error === "object" && "type" in error) {
      throw error;
    }

    // Wrap unknown errors
    const wrappedError: SendTestNotificationError = {
      message: error instanceof Error ? error.message : "An unknown error occurred",
      type: "unknown",
    };
    throw wrappedError;
  }
}
