import * as Location from "expo-location";
import { Alert, Linking, Platform } from "react-native";
import { UserLocation } from "../slices/userLocationSlice";
import {
  extractPincodeFromText,
  googlePlacesService,
} from "./googlePlaces";

const GPS_TIMEOUT_MS = 15000;

export type LocationAccessIssue =
  | "permission_denied"
  | "permission_blocked"
  | "services_disabled"
  | "unavailable";

export type ResolveLocationResult =
  | { ok: true; location: UserLocation }
  | { ok: false; reason: LocationAccessIssue };

export type LocationPromptAction =
  | "opened_settings"
  | "retry"
  | "dismissed";

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error("Location request timed out")),
      ms,
    );
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function getDevicePosition(): Promise<Location.LocationObject | null> {
  try {
    return await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      }),
      GPS_TIMEOUT_MS,
    );
  } catch (error) {
    console.warn(
      "[deviceLocation] Current position failed, trying last known:",
      error,
    );
  }

  try {
    return await Location.getLastKnownPositionAsync();
  } catch (error) {
    console.warn("[deviceLocation] Last known position failed:", error);
    return null;
  }
}

function readablePlace(value: string | null | undefined): string {
  const text = (value || "").trim();
  if (!text || /^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(text)) return "";
  return text;
}

async function reverseGeocodeOnDevice(
  latitude: number,
  longitude: number,
): Promise<UserLocation | null> {
  try {
    const places = await Location.reverseGeocodeAsync({ latitude, longitude });
    const place = places?.[0];
    if (!place) return null;
    const city =
      place.city || place.subregion || place.district || place.region || "";
    const area = place.name || place.street || place.district || "";
    const label =
      readablePlace([city, place.region].filter(Boolean).join(", ")) ||
      readablePlace(city) ||
      "Current location";
    const address =
      readablePlace(
        [area, city, place.region, place.country].filter(Boolean).join(", "),
      ) || label;
    return {
      latitude,
      longitude,
      address,
      label,
      pincode: place.postalCode?.trim() || null,
    };
  } catch (error) {
    console.warn("[deviceLocation] Device reverse geocode failed:", error);
    return null;
  }
}

async function buildUserLocation(
  latitude: number,
  longitude: number,
): Promise<UserLocation> {
  try {
    const result = await googlePlacesService.reverseGeocode(
      latitude,
      longitude,
    );
    const address = readablePlace(result?.address);
    const label = readablePlace(result?.label) || address;
    if (result && (address || label)) {
      return {
        latitude,
        longitude,
        address: address || label,
        label: label || address,
        pincode:
          result.pincode?.trim() ||
          extractPincodeFromText(result.address) ||
          null,
      };
    }
  } catch (error) {
    console.warn("[deviceLocation] Reverse geocode failed:", error);
  }

  const onDevice = await reverseGeocodeOnDevice(latitude, longitude);
  if (onDevice) return onDevice;

  return {
    latitude,
    longitude,
    address: "Current location",
    label: "Current location",
    pincode: null,
  };
}

/** Try Android's system "turn on location" sheet when GPS is off. */
export async function tryEnableAndroidLocationServices(): Promise<boolean> {
  if (Platform.OS !== "android") {
    return false;
  }
  try {
    await Location.enableNetworkProviderAsync();
    return await Location.hasServicesEnabledAsync();
  } catch {
    return false;
  }
}

export async function resolveCurrentUserLocationDetailed(): Promise<ResolveLocationResult> {
  const existing = await Location.getForegroundPermissionsAsync();
  let status = existing.status;

  if (status !== "granted") {
    if (!existing.canAskAgain) {
      return { ok: false, reason: "permission_blocked" };
    }
    const requested = await Location.requestForegroundPermissionsAsync();
    status = requested.status;
    if (status !== "granted") {
      return {
        ok: false,
        reason: requested.canAskAgain === false
          ? "permission_blocked"
          : "permission_denied",
      };
    }
  }

  let servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    // Android can show a one-tap system dialog before we ask the user to open Settings.
    servicesEnabled = await tryEnableAndroidLocationServices();
  }
  if (!servicesEnabled) {
    return { ok: false, reason: "services_disabled" };
  }

  const position = await getDevicePosition();
  if (!position) {
    return { ok: false, reason: "unavailable" };
  }

  const location = await buildUserLocation(
    position.coords.latitude,
    position.coords.longitude,
  );
  return { ok: true, location };
}

export async function resolveCurrentUserLocation(): Promise<UserLocation | null> {
  const result = await resolveCurrentUserLocationDetailed();
  return result.ok ? result.location : null;
}

function promptCopy(reason: LocationAccessIssue): {
  title: string;
  message: string;
} {
  switch (reason) {
    case "services_disabled":
      return {
        title: "Turn on location",
        message:
          "Location is turned off on your device. Turn it on so we can show your current area for delivery and nearby products.",
      };
    case "permission_blocked":
      return {
        title: "Allow location access",
        message:
          "Location permission is blocked for Instyle Hub. Enable it in Settings so we can use your current location.",
      };
    case "permission_denied":
      return {
        title: "Allow location access",
        message:
          "Instyle Hub needs your location to show nearby products and delivery options.",
      };
    default:
      return {
        title: "Location unavailable",
        message:
          "We could not get your current location. Make sure location is on and try again.",
      };
  }
}

/**
 * Asks the user to enable location / open Settings.
 * Returns whether they opened Settings (retry on resume), want an in-app retry, or dismissed.
 */
export function promptToEnableLocation(
  reason: LocationAccessIssue,
): Promise<LocationPromptAction> {
  const { title, message } = promptCopy(reason);
  const openSettings =
    reason === "services_disabled" || reason === "permission_blocked";

  return new Promise((resolve) => {
    Alert.alert(title, message, [
      {
        text: "Not now",
        style: "cancel",
        onPress: () => resolve("dismissed"),
      },
      openSettings
        ? {
            text: "Open settings",
            onPress: () => {
              Linking.openSettings().catch(() => {});
              resolve("opened_settings");
            },
          }
        : {
            text: reason === "permission_denied" ? "Allow" : "Try again",
            onPress: () => resolve("retry"),
          },
    ]);
  });
}

/**
 * Resolves GPS location and, when needed, prompts the user to turn location on.
 */
export async function ensureCurrentUserLocation(options?: {
  prompt?: boolean;
}): Promise<{
  location: UserLocation | null;
  openedSettings: boolean;
}> {
  const prompt = options?.prompt ?? true;
  let result = await resolveCurrentUserLocationDetailed();

  if (result.ok) {
    return { location: result.location, openedSettings: false };
  }

  if (!prompt) {
    return { location: null, openedSettings: false };
  }

  const action = await promptToEnableLocation(result.reason);
  if (action === "dismissed") {
    return { location: null, openedSettings: false };
  }
  if (action === "opened_settings") {
    return { location: null, openedSettings: true };
  }

  // "Allow" / retry — request permission / GPS again.
  result = await resolveCurrentUserLocationDetailed();
  if (result.ok) {
    return { location: result.location, openedSettings: false };
  }

  // Still blocked or GPS off — send them to Settings once.
  if (
    result.reason === "services_disabled" ||
    result.reason === "permission_blocked"
  ) {
    const followUp = await promptToEnableLocation(result.reason);
    if (followUp === "opened_settings") {
      return { location: null, openedSettings: true };
    }
  }

  return { location: null, openedSettings: false };
}
