import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";

export type NetworkStatus = "unknown" | "online" | "offline";

/** Lightweight reachability probe — no native NetInfo module required. */
const CHECK_URL = "https://clients3.google.com/generate_204";
const CHECK_TIMEOUT_MS = 5000;
const POLL_WHILE_OFFLINE_MS = 4000;
const OFFLINE_DEBOUNCE_MS = 400;

async function probeInternet(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(CHECK_URL, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    // Any successful / expected connectivity response means we're online.
    return response.ok || response.status === 204;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Tracks device connectivity via a JS reachability probe.
 * Starts as "unknown" to avoid a brief flash of app content before we know
 * the network is down.
 */
export function useNetworkStatus() {
  const [status, setStatus] = useState<NetworkStatus>("unknown");
  const statusRef = useRef<NetworkStatus>(status);
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  statusRef.current = status;

  const applyOnline = useCallback((online: boolean) => {
    if (online) {
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = null;
      }
      setStatus("online");
      return;
    }

    // Debounce offline briefly so flaky transitions don't flicker the gate.
    if (offlineTimerRef.current) return;
    offlineTimerRef.current = setTimeout(() => {
      offlineTimerRef.current = null;
      setStatus("offline");
    }, OFFLINE_DEBOUNCE_MS);
  }, []);

  const refresh = useCallback(async () => {
    const online = await probeInternet();
    applyOnline(online);
    return online;
  }, [applyOnline]);

  useEffect(() => {
    let mounted = true;

    const runCheck = async () => {
      const online = await probeInternet();
      if (!mounted) return;
      applyOnline(online);
    };

    runCheck();

    // If the probe never settles (rare RN abort quirks), leave "unknown"
    // so OfflineGate can time out and unblock the app.
    const unknownFallback = setTimeout(() => {
      if (statusRef.current === "unknown") {
        setStatus("online");
      }
    }, CHECK_TIMEOUT_MS + 1500);

    const onAppState = (next: AppStateStatus) => {
      if (next === "active") {
        runCheck();
      }
    };
    const appSub = AppState.addEventListener("change", onAppState);

    const pollTimer = setInterval(() => {
      if (statusRef.current === "online") return;
      runCheck();
    }, POLL_WHILE_OFFLINE_MS);

    return () => {
      mounted = false;
      appSub.remove();
      clearInterval(pollTimer);
      clearTimeout(unknownFallback);
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
      }
    };
  }, [applyOnline]);

  return {
    status,
    isOnline: status === "online",
    isOffline: status === "offline",
    isUnknown: status === "unknown",
    refresh,
  };
}
