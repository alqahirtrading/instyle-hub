import { router } from "expo-router";
import { store } from "../store/store";

export function isMerchantSession() {
  const { user, userProfile, isGuest } = store.getState().auth;
  return Boolean(
    user?.id &&
      user.id !== "guest" &&
      !isGuest &&
      userProfile?.user_type === "merchant",
  );
}

export function homeRoute() {
  return isMerchantSession() ? "/(tabs)/dashboard" : "/(tabs)";
}

/** Switch to the Home tab without stacking another copy of it. */
export function focusHomeTab() {
  const tab = isMerchantSession() ? "dashboard" : "index";
  try {
    const { store: routerStore } = require("expo-router/build/global-state/router-store");
    const ref = routerStore.navigationRef?.current ?? routerStore.navigationRef;
    if (typeof ref?.navigate === "function") {
      ref.navigate("(tabs)", { screen: tab });
      return;
    }
  } catch {
    // Fall through to the public router.
  }
  router.navigate(homeRoute());
}

/** Back one screen, or the home tab when there is nowhere to pop. */
export function goBackWithinApp() {
  if (router.canDismiss()) {
    router.back();
    return;
  }
  focusHomeTab();
}

