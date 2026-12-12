import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { useAppState } from "../hooks/useAppState";
import { useUserProfile } from "../hooks/useUserProfile";

export const AppStateRestorer: React.FC = () => {
  const { isAuthenticated, needsProfile, userProfile } = useUserProfile();
  const { appState, isStateValid } = useAppState();
  const [hasRestored, setHasRestored] = useState(false);

  useEffect(() => {
    const restoreState = async () => {
      // Only restore once and only if we haven't already restored
      if (hasRestored || !appState || !isStateValid(appState)) {
        return;
      }

      // Only restore if there's a significant state mismatch
      // and the user is not currently on a valid screen
      const currentPath = router.getCurrentPath();

      if (appState.isAuthenticated && !isAuthenticated) {
        // User was authenticated but is not now - this is a logout scenario
        // Don't restore, let the app handle logout naturally
        return;
      }

      if (!appState.isAuthenticated && isAuthenticated) {
        // User was not authenticated but is now - this is a login scenario
        // Only restore if they're still on login screen
        if (currentPath.includes("/onboarding/login")) {
          if (needsProfile) {
            router.replace("/onboarding/UserType");
          } else if (userProfile) {
            router.replace("/(tabs)");
          }
          setHasRestored(true);
        }
      }
    };

    // Only restore state after a longer delay and only once
    const timer = setTimeout(restoreState, 3000);
    return () => clearTimeout(timer);
  }, [
    appState,
    isAuthenticated,
    needsProfile,
    userProfile,
    isStateValid,
    hasRestored,
  ]);

  // This component doesn't render anything
  return null;
};
