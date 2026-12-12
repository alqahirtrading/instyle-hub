import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { useUserProfile } from "./useUserProfile";

interface AppStateData {
  lastScreen: string;
  timestamp: number;
  isAuthenticated: boolean;
  needsProfile: boolean;
  userType?: string;
}

const APP_STATE_KEY = "app_state";

export const useAppState = () => {
  const [appState, setAppState] = useState<AppStateData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { isAuthenticated, needsProfile, userProfile } = useUserProfile();

  // Save app state to AsyncStorage
  const saveAppState = async (screen: string, userType?: string) => {
    try {
      const stateData: AppStateData = {
        lastScreen: screen,
        timestamp: Date.now(),
        isAuthenticated,
        needsProfile,
        userType,
      };

      await AsyncStorage.setItem(APP_STATE_KEY, JSON.stringify(stateData));
      setAppState(stateData);
    } catch (error) {
      console.error("Failed to save app state:", error);
    }
  };

  // Load app state from AsyncStorage
  const loadAppState = async () => {
    try {
      const storedState = await AsyncStorage.getItem(APP_STATE_KEY);
      if (storedState) {
        const parsedState: AppStateData = JSON.parse(storedState);
        setAppState(parsedState);
        return parsedState;
      }
    } catch (error) {
      console.error("Failed to load app state:", error);
    }
    return null;
  };

  // Clear app state
  const clearAppState = async () => {
    try {
      await AsyncStorage.removeItem(APP_STATE_KEY);
      setAppState(null);
    } catch (error) {
      console.error("Failed to clear app state:", error);
    }
  };

  // Check if saved state is valid (within 24 hours)
  const isStateValid = (state: AppStateData) => {
    return Date.now() - state.timestamp < 24 * 60 * 60 * 1000;
  };

  // Load state on mount
  useEffect(() => {
    const loadInitialState = async () => {
      setIsLoading(true);
      const savedState = await loadAppState();

      // Clear invalid state
      if (savedState && !isStateValid(savedState)) {
        await clearAppState();
      }

      setIsLoading(false);
    };

    loadInitialState();
  }, []);

  return {
    appState,
    isLoading,
    saveAppState,
    loadAppState,
    clearAppState,
    isStateValid,
  };
};
