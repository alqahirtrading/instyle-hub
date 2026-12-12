import * as Linking from "expo-linking";
import { loginWithTokens } from "../actions/authActions";
import { store } from "../store/store";
import { extractTokensFromUrl, parseSupabaseUrl } from "../utils/urlUtils";

/**
 * Get initial URL for deep linking
 */
export const getInitialURL = async (): Promise<string | null> => {
  const url = await Linking.getInitialURL();
  
  if (url !== null) {
    return parseSupabaseUrl(url);
  }
  
  return url;
};

/**
 * Subscribe to URL changes and handle Supabase authentication
 */
export const subscribe = (listener: (url: string) => void) => {
  const onReceiveURL = ({ url }: { url: string }) => {
    console.log("Received URL:", url);
    
    // Parse the Supabase URL to convert # to ?
    const transformedUrl = parseSupabaseUrl(url);
    console.log("Transformed URL:", transformedUrl);
    
    // Extract tokens from the URL
    const { access_token, refresh_token } = extractTokensFromUrl(transformedUrl);
    console.log("Extracted tokens:", { access_token: !!access_token, refresh_token: !!refresh_token });
    
    // If we have tokens, login the user
    if (access_token && refresh_token) {
      console.log("Dispatching loginWithTokens");
      store.dispatch(loginWithTokens({ access_token, refresh_token }));
    }
    
    // Call the listener to let React Navigation handle the URL
    listener(transformedUrl);
  };

  const subscription = Linking.addEventListener("url", onReceiveURL);

  // Cleanup
  return () => {
    subscription.remove();
  };
};

/**
 * Create the linking configuration for Expo Router
 */
export const linking = {
  prefixes: [Linking.createURL("/")],
  config: {
    screens: {
      "auth/callback": "/auth/callback",
      "onboarding/newPassword": "/onboarding/newPassword",
    },
  },
  getInitialURL,
  subscribe,
};
