import { useCallback, useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { ensureCurrentUserLocation } from "../src/services/deviceLocation";
import {
  isLegacyDubaiDefault,
  setUserLocation,
  SRINAGAR_DEFAULT_LOCATION,
} from "../src/slices/userLocationSlice";
import { useAppDispatch } from "../src/store/hooks";
import { persistor, store } from "../src/store/store";

function whenPersistorReady(): Promise<void> {
  if (persistor.getState().bootstrapped) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) {
        unsubscribe();
        resolve();
      }
    });
  });
}

/**
 * Fetches device GPS once when the app session starts (cold open / process start).
 * If location is off / blocked, prompts the user to turn it on.
 * Retries once when returning from Settings. Does not overwrite a manual pick
 * on later tab focus / pull-to-refresh.
 */
export function useBootstrapDeviceLocation() {
  const dispatch = useAppDispatch();
  const fetchingRef = useRef(false);
  const didBootstrapRef = useRef(false);
  const pendingSettingsRetryRef = useRef(false);
  const promptedThisSessionRef = useRef(false);

  const loadCurrentLocation = useCallback(
    async (options?: { prompt?: boolean }) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;

      const shouldPrompt =
        options?.prompt === true && !promptedThisSessionRef.current;

      try {
        await whenPersistorReady();
        const saved = store.getState().userLocation;
        if (!saved?.address || isLegacyDubaiDefault(saved)) {
          dispatch(setUserLocation(SRINAGAR_DEFAULT_LOCATION));
        }
        const { location, openedSettings } = await ensureCurrentUserLocation({
          prompt: shouldPrompt,
        });

        if (shouldPrompt) {
          promptedThisSessionRef.current = true;
        }

        if (location) {
          dispatch(setUserLocation(location));
          pendingSettingsRetryRef.current = false;
          return;
        }

        if (openedSettings) {
          pendingSettingsRetryRef.current = true;
        }
      } catch (error) {
        console.warn("[deviceLocation] Could not read current location:", error);
      } finally {
        fetchingRef.current = false;
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (didBootstrapRef.current) return;
    didBootstrapRef.current = true;
    loadCurrentLocation({ prompt: true });
  }, [loadCurrentLocation]);

  useEffect(() => {
    const onChange = (nextState: AppStateStatus) => {
      if (nextState !== "active" || !pendingSettingsRetryRef.current) {
        return;
      }
      pendingSettingsRetryRef.current = false;
      // User may have just enabled location in Settings — retry without another alert.
      loadCurrentLocation({ prompt: false });
    };

    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, [loadCurrentLocation]);

  return { refreshLocation: () => loadCurrentLocation({ prompt: true }) };
}
