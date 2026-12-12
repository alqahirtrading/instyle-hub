import AsyncStorage from "@react-native-async-storage/async-storage";

const HAS_PROMPTED_DEVICE_LOCATION_KEY = "hasPromptedDeviceLocation";

export async function hasPromptedDeviceLocation(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(HAS_PROMPTED_DEVICE_LOCATION_KEY);
    return value === "true";
  } catch {
    return false;
  }
}

export async function markDeviceLocationPrompted(): Promise<void> {
  try {
    await AsyncStorage.setItem(HAS_PROMPTED_DEVICE_LOCATION_KEY, "true");
  } catch (error) {
    console.warn("[deviceLocation] Failed to persist prompt flag:", error);
  }
}
