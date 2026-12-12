import AsyncStorage from "@react-native-async-storage/async-storage";

/** Survives app restarts; wiped on uninstall/reinstall. */
const HAS_SEEN_WELCOME_KEY = "hasSeenWelcome";

export async function hasSeenWelcome(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(HAS_SEEN_WELCOME_KEY);
    return value === "true";
  } catch {
    return false;
  }
}

export async function markWelcomeSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(HAS_SEEN_WELCOME_KEY, "true");
  } catch (error) {
    console.warn("[welcome] Failed to persist welcome flag:", error);
  }
}
