import { useEffect, useRef } from "react";
import {
  checkUserHasProfile,
  CreateProfileCredentials,
  createUserProfile,
  deleteUserProfile,
  fetchUserProfile,
  UpdateProfileCredentials,
  updateUserProfile,
} from "../src/actions/authActions";
import { clearUserData, syncUserState } from "../src/slices/authSlice";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";

export const useUserProfile = () => {
  const dispatch = useAppDispatch();
  const isCheckingProfile = useRef(false);
  const lastCheckTime = useRef(0);
  const {
    user,
    userProfile,
    loading,
    profileLoading,
    error,
    profileError,
    isAuthenticated,
    needsProfile,
    isGuest,
  } = useAppSelector((state) => state.auth);

  const hasRealSession = Boolean(
    isAuthenticated && user?.id && user.id !== "guest" && !isGuest,
  );

  // Handle profile loading when user is authenticated
  useEffect(() => {
    const now = Date.now();
    const timeSinceLastCheck = now - lastCheckTime.current;

    // Only run if we have a user but no profile and we're not already checking
    // Add a 2-second cooldown to prevent rapid successive calls
    if (
      hasRealSession &&
      !userProfile &&
      !profileLoading &&
      !isCheckingProfile.current &&
      timeSinceLastCheck > 2000
    ) {
      lastCheckTime.current = now;

      // If we don't know if user needs a profile, check first
      if (needsProfile === undefined || needsProfile === null) {
        console.log("Checking if user has profile...");
        isCheckingProfile.current = true;
        dispatch(checkUserHasProfile()).finally(() => {
          isCheckingProfile.current = false;
        });
      }
      // If we know user has a profile (needsProfile === false), fetch it
      else if (needsProfile === false) {
        console.log("Fetching user profile...");
        isCheckingProfile.current = true;
        dispatch(fetchUserProfile()).finally(() => {
          isCheckingProfile.current = false;
        });
      }
      // If we know user needs a profile (needsProfile === true), don't fetch
    }
  }, [hasRealSession, userProfile, profileLoading, needsProfile, dispatch]);

  // Sync user state after profile operations
  useEffect(() => {
    if (hasRealSession) {
      dispatch(syncUserState());
    }
  }, [hasRealSession, user, userProfile, needsProfile, dispatch]);

  const fetchProfile = () => {
    if (hasRealSession) {
      return dispatch(fetchUserProfile());
    }
    return Promise.reject(new Error("User not authenticated"));
  };

  const createProfile = (credentials: CreateProfileCredentials) => {
    if (hasRealSession) {
      return dispatch(createUserProfile(credentials)).then((result) => {
        if (createUserProfile.fulfilled.match(result)) {
          dispatch(syncUserState());
          return result;
        }
        const message =
          typeof result.payload === "string"
            ? result.payload
            : "Failed to create user profile";
        throw new Error(message);
      });
    }
    return Promise.reject(new Error("User not authenticated"));
  };

  const updateProfile = (credentials: UpdateProfileCredentials) => {
    if (hasRealSession) {
      return dispatch(updateUserProfile(credentials)).then((result) => {
        if (updateUserProfile.fulfilled.match(result)) {
          dispatch(syncUserState());
          return result;
        }
        const message =
          typeof result.payload === "string"
            ? result.payload
            : "Failed to update user profile";
        throw new Error(message);
      });
    }
    return Promise.reject(new Error("User not authenticated"));
  };

  const deleteProfile = () => {
    if (hasRealSession) {
      return dispatch(deleteUserProfile()).then((result) => {
        if (deleteUserProfile.fulfilled.match(result)) {
          dispatch(syncUserState());
        }
        return result;
      });
    }
    return Promise.reject(new Error("User not authenticated"));
  };

  const checkProfile = () => {
    if (hasRealSession) {
      return dispatch(checkUserHasProfile()).then((result) => {
        if (checkUserHasProfile.fulfilled.match(result)) {
          dispatch(syncUserState());
        }
        return result;
      });
    }
    return Promise.reject(new Error("User not authenticated"));
  };

  const clearAllUserData = () => {
    dispatch(clearUserData());
  };

  return {
    // State
    user,
    userProfile,
    loading: loading || profileLoading,
    error: error || profileError,
    isAuthenticated,
    needsProfile,
    isGuest,

    // Actions
    fetchProfile,
    createProfile,
    updateProfile,
    deleteProfile,
    checkProfile,
    clearAllUserData,

    // Computed values
    hasProfile: !!userProfile,
    isProfileLoading: profileLoading,
    profileError,
    hasRealSession,
  };
};
