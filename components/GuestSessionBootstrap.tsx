import { useEffect, useState } from "react";
import { enterGuestMode } from "../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { persistor } from "../src/store/store";

/**
 * Ensures logged-out launches get a guest session even when cold deep links
 * skip the splash route (app/index) that previously owned this bootstrap.
 */
export default function GuestSessionBootstrap() {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user, isGuest } = useAppSelector(
    (state) => state.auth,
  );
  const [isRehydrated, setIsRehydrated] = useState(
    persistor.getState().bootstrapped,
  );

  const isRealSession = Boolean(
    isAuthenticated && user?.id && user.id !== "guest" && !isGuest,
  );

  useEffect(() => {
    if (isRehydrated) {
      return;
    }
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) {
        setIsRehydrated(true);
      }
    });
    return unsubscribe;
  }, [isRehydrated]);

  useEffect(() => {
    if (!isRehydrated || isGuest) {
      return;
    }
    if (!isRealSession) {
      console.log("No real session on launch - entering guest mode");
      dispatch(enterGuestMode());
    }
  }, [dispatch, isGuest, isRealSession, isRehydrated]);

  return null;
}
