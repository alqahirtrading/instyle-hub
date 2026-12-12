import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";
import { SupabaseKey, SupabaseUrl } from "./ApiUtills";

const FETCH_TIMEOUT_MS = 25000; // 25s so slow networks can still complete
const NETWORK_ERROR_LOG_THROTTLE_MS = 60000; // Log same error at most once per minute
let lastNetworkErrorLog = 0;
let lastNetworkErrorUrl = "";

/** Wrap fetch: timeout, clearer network errors, and throttle repeated error logs. */
const supabaseFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : (input as Request).url;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const initWithSignal = {
    ...init,
    signal: (init as any)?.signal ?? controller.signal,
  };

  try {
    const response = await fetch(input, initWithSignal);
    clearTimeout(timeoutId);
    return response;
  } catch (e) {
    clearTimeout(timeoutId);
    const method =
      (init as any)?.method ??
      (typeof input === "string" ? "GET" : (input as Request).method);

    const rawMessage = e instanceof Error ? e.message : "Network request failed";
    const isAbort = e instanceof Error && e.name === "AbortError";
    const isNetworkFailure =
      isAbort ||
      (e instanceof TypeError && rawMessage?.toLowerCase().includes("fetch")) ||
      rawMessage === "Network request failed" ||
      /network request failed|failed to fetch|load failed/i.test(rawMessage);
    const message = isAbort
      ? "Request timed out. Check internet connection and try again."
      : isNetworkFailure
        ? "Network error: cannot reach Supabase. Check internet connection and that the Supabase project is not paused."
        : rawMessage;

    const now = Date.now();
    const shouldLog =
      now - lastNetworkErrorLog > NETWORK_ERROR_LOG_THROTTLE_MS ||
      lastNetworkErrorUrl !== url;
    if (shouldLog && isNetworkFailure) {
      lastNetworkErrorLog = now;
      lastNetworkErrorUrl = url;
      console.warn("[Supabase] Network error", { message, method, url });
    }
    throw new Error(message);
  }
};

const supabase = createClient(SupabaseUrl, SupabaseKey, {
  global: { fetch: supabaseFetch },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** Simple debug helper to test connectivity to homepage sections metadata. */
export async function debugSupabaseHomepageConnection() {
  try {
    console.log(
      "[Supabase][Debug] Testing connection to homepage_sections table...",
    );
    const { data, error } = await supabase
      .from("homepage_sections")
      .select("id")
      .limit(1);
    if (error) {
      console.error(
        "[Supabase][Debug] homepage_sections connectivity FAILED",
        error,
      );
    } else {
      console.log(
        "[Supabase][Debug] homepage_sections connectivity OK",
        { rows: data?.length ?? 0 },
      );
    }
  } catch (e) {
    console.error(
      "[Supabase][Debug] Unexpected error testing homepage_sections connectivity",
      e,
    );
  }
}

export default supabase;
