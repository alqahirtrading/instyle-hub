import { User } from "@supabase/supabase-js";
import { Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import supabase from "../../constants/supabase";
import { extractTokensFromUrl } from "../utils/urlUtils";

export interface SocialAuthResult {
  user: User;
  needsProfile: boolean;
  isNewUser: boolean;
  access_token?: string;
  refresh_token?: string;
}

// Google Sign In
export const handleGoogleSignIn = async (): Promise<SocialAuthResult> => {
  try {
    console.log("Starting Google sign in...");
    console.log("Redirect URL: instylehub://auth/callback");

    // Use Supabase's built-in OAuth flow
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: "instylehub://auth/callback",
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    console.log("OAuth response data:", data);
    console.log("OAuth response error:", error);

    if (error) {
      console.log("Supabase OAuth error:", error);
      throw new Error(error.message);
    }

    console.log("OAuth flow initiated successfully");

    // Open the OAuth URL - use Safari View Controller on iOS, external browser on Android
    if (data?.url) {
      console.log("Opening OAuth URL:", data.url);
      try {
        if (Platform.OS === "ios") {
          // Use Safari View Controller on iOS for better UX
          console.log("Opening OAuth URL in Safari View Controller (iOS)");
          const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            "instylehub://auth/callback"
          );

          console.log("Safari View Controller result:", result.type);

          if (result.type === "success" && result.url) {
            // Extract tokens from the callback URL
            const { access_token, refresh_token } = extractTokensFromUrl(result.url);
            console.log("Tokens extracted from callback URL:", {
              hasAccessToken: !!access_token,
              hasRefreshToken: !!refresh_token,
            });

            // Return tokens so login.tsx can navigate to callback
            return {
              user: null as any, // Will be set in callback
              needsProfile: false, // Will be determined in callback
              isNewUser: false, // Will be determined in callback
              access_token: access_token || undefined,
              refresh_token: refresh_token || undefined,
            };
          } else if (result.type === "cancel") {
            console.log("User cancelled OAuth flow");
            throw new Error("OAuth flow was cancelled");
          } else {
            console.log("OAuth flow completed but no URL returned");
            // Fall through to return default result
          }
        } else {
          // Android: Use external browser (existing behavior)
          console.log("Opening OAuth URL in external browser (Android)");
          await Linking.openURL(data.url);
          console.log("Opened OAuth URL in external browser via Linking");
        }
      } catch (browserError) {
        console.log("Browser error:", browserError);
        throw new Error("Failed to open OAuth browser");
      }
    }

    // For OAuth flows, we need to wait for the callback to complete
    // Return a special result that indicates the OAuth flow is in progress
    return {
      user: null as any, // Will be set in callback
      needsProfile: false, // Will be determined in callback
      isNewUser: false, // Will be determined in callback
    };
  } catch (error) {
    console.log("Google sign in error:", error);
    throw error;
  }
};

// Apple Sign In - OAuth Flow
export const handleAppleSignIn = async (): Promise<SocialAuthResult> => {
  try {
    console.log("Starting Apple sign in...");
    console.log("Redirect URL: instylehub://auth/callback");

    // Use Supabase's built-in OAuth flow
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "apple",
      options: {
        redirectTo: "instylehub://auth/callback",
      },
    });

    console.log("OAuth response data:", data);
    console.log("OAuth response error:", error);

    if (error) {
      console.log("Supabase OAuth error:", error);
      throw new Error(error.message);
    }

    console.log("OAuth flow initiated successfully");

    // Open the OAuth URL - use Safari View Controller on iOS, external browser on Android
    if (data?.url) {
      console.log("Opening OAuth URL:", data.url);
      try {
        if (Platform.OS === "ios") {
          // Use Safari View Controller on iOS for better UX
          console.log("Opening OAuth URL in Safari View Controller (iOS)");
          const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            "instylehub://auth/callback"
          );

          console.log("Safari View Controller result:", result.type);

          if (result.type === "success" && result.url) {
            // Extract tokens from the callback URL
            const { access_token, refresh_token } = extractTokensFromUrl(result.url);
            console.log("Tokens extracted from callback URL:", {
              hasAccessToken: !!access_token,
              hasRefreshToken: !!refresh_token,
            });

            // Return tokens so login.tsx can navigate to callback
            return {
              user: null as any, // Will be set in callback
              needsProfile: false, // Will be determined in callback
              isNewUser: false, // Will be determined in callback
              access_token: access_token || undefined,
              refresh_token: refresh_token || undefined,
            };
          } else if (result.type === "cancel") {
            console.log("User cancelled OAuth flow");
            throw new Error("OAuth flow was cancelled");
          } else {
            console.log("OAuth flow completed but no URL returned");
            // Fall through to return default result
          }
        } else {
          // Android: Use external browser (existing behavior)
          console.log("Opening OAuth URL in external browser (Android)");
          await Linking.openURL(data.url);
          console.log("Opened OAuth URL in external browser via Linking");
        }
      } catch (browserError) {
        console.log("Browser error:", browserError);
        throw new Error("Failed to open OAuth browser");
      }
    }

    // For OAuth flows, we need to wait for the callback to complete
    // Return a special result that indicates the OAuth flow is in progress
    return {
      user: null as any, // Will be set in callback
      needsProfile: false, // Will be determined in callback
      isNewUser: false, // Will be determined in callback
    };
  } catch (error) {
    console.log("Apple sign in error:", error);
    throw error;
  }
};

// Process OAuth callback and check user status
export const processOAuthCallback = async (): Promise<SocialAuthResult> => {
  try {
    console.log("Processing OAuth callback...");

    // Get the current user from the session
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      console.log("Failed to get user from session:", userError);
      throw new Error("Failed to get user information");
    }

    console.log("OAuth user authenticated:", {
      id: user.id,
      email: user.email,
      provider: user.app_metadata?.provider,
    });

    // Check if user profile already exists in our users table
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id, email, name, user_type")
      .eq("id", user.id)
      .single();

    console.log("User profile check result:", {
      existingProfile,
      checkError: checkError?.code,
      checkErrorMessage: checkError?.message,
    });

    if (checkError && checkError.code !== "PGRST116") {
      // PGRST116 means no rows found, which is expected for new users
      console.log("Error checking user profile:", checkError);
      throw new Error("Failed to check user profile");
    }

    const needsProfile = !existingProfile;
    const isNewUser = needsProfile;

    console.log("OAuth callback result:", {
      needsProfile,
      isNewUser,
      hasExistingProfile: !!existingProfile,
    });

    return {
      user,
      needsProfile,
      isNewUser,
    };
  } catch (error) {
    console.log("Process OAuth callback error:", error);
    throw error;
  }
};
