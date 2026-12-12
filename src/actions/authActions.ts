import { createAsyncThunk } from "@reduxjs/toolkit";
import { User } from "@supabase/supabase-js";
import supabase from "../../constants/supabase";
import {
  authenticateWithBiometric,
  BiometricSetupResult,
  disableBiometricAuth,
  isBiometricAvailable,
  isBiometricEnabled,
  setupBiometricAuth,
} from "../services/biometricAuth";
import {
  handleAppleSignIn,
  handleGoogleSignIn,
  processOAuthCallback,
} from "../services/socialAuth";
import {
  clearStoredCredentials as clearStoredCredentialsAction,
  storeCredentials as storeCredentialsAction,
} from "../slices/authSlice";
import { UserProfile } from "../types/auth";
import {
  clearStoredCredentials,
  clearUserDataKeepCredentials,
  getStoredCredentials,
  storeCredentials,
} from "../utils/credentialStorage";

/** Prefer local session (works for phone OTP); fall back to server getUser(). */
async function resolveAuthenticatedUser(
  getState?: () => { auth?: { user?: User | null; isGuest?: boolean } },
): Promise<User | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  const sessionUser = sessionData.session?.user;
  if (sessionUser?.id && sessionUser.id !== "guest") {
    return sessionUser;
  }

  const { data: userData } = await supabase.auth.getUser();
  if (userData.user?.id && userData.user.id !== "guest") {
    return userData.user;
  }

  const reduxUser = getState?.()?.auth?.user;
  const isGuest = getState?.()?.auth?.isGuest;
  if (
    !isGuest &&
    reduxUser?.id &&
    reduxUser.id !== "guest" &&
    sessionData.session?.refresh_token
  ) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session?.user?.id) {
      return refreshed.session.user;
    }
  }

  return null;
}

export interface SignupCredentials {
  email: string;
  password: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface PhoneOTPCredentials {
  phone: string;
}

export interface VerifyOTPCredentials {
  phone: string;
  token: string;
}

export interface CreateProfileCredentials {
  name: string;
  phone: string;
  address: string;
  is_client: boolean;
  user_type: "customer" | "merchant";
  email?: string;
  city?: string | null;
  country?: string | null;
  personal_address?: string | null;
  pincode?: string | null;
  store_name?: string;
  business_type?: string;
  trade_license?: string | null;
  vat_number?: string | null;
  bank_account_details?: string | null;

  // Bank Account Details
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  bank_name?: string | null;
  bank_address?: string | null;
  bank_ifsc_code?: string | null;

  business_latitude?: number | null;
  business_longitude?: number | null;
}

export interface UpdateProfileCredentials {
  name?: string;
  phone?: string;
  address?: string;
  city?: string | null;
  country?: string | null;
  profile_image?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  email?: string | null;
  store_name?: string;
  business_type?: string;
  trade_license?: string | null;
  vat_number?: string | null;
  bank_account_details?: string | null;

  // Bank Account Details
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  bank_name?: string | null;
  bank_address?: string | null;
  bank_ifsc_code?: string | null;

  business_latitude?: number | null;
  business_longitude?: number | null;
}

export interface SignupResponse {
  user: User;
  needsVerification: boolean;
}

// Google Sign In action
export const googleSignIn = createAsyncThunk<
  {
    user: User;
    needsProfile: boolean;
    isNewUser: boolean;
    access_token?: string;
    refresh_token?: string;
  },
  void,
  { rejectValue: string }
>("auth/googleSignIn", async (_, { rejectWithValue }) => {
  try {
    const result = await handleGoogleSignIn();

    // If the OAuth flow is initiated, we need to wait for the callback
    // The actual authentication will happen in the callback
    if (!result.user) {
      // OAuth flow initiated, don't throw error, just return a special state
      // The callback will handle the actual authentication
      // Include tokens if they were returned (iOS Safari View Controller flow)
      return {
        user: null as any,
        needsProfile: false,
        isNewUser: false,
        access_token: result.access_token,
        refresh_token: result.refresh_token,
      };
    }

    return result;
  } catch (error) {
    console.log("Google sign in error:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Google sign in failed"
    );
  }
});

// Apple Sign In action
export const appleSignIn = createAsyncThunk<
  {
    user: User;
    needsProfile: boolean;
    isNewUser: boolean;
    access_token?: string;
    refresh_token?: string;
  },
  void,
  { rejectValue: string }
>("auth/appleSignIn", async (_, { rejectWithValue }) => {
  try {
    const result = await handleAppleSignIn();

    // If the OAuth flow is initiated, we need to wait for the callback
    // The actual authentication will happen in the callback
    if (!result.user) {
      // OAuth flow initiated, don't throw error, just return a special state
      // The callback will handle the actual authentication
      // Include tokens if they were returned (iOS Safari View Controller flow)
      return {
        user: null as any,
        needsProfile: false,
        isNewUser: false,
        access_token: result.access_token,
        refresh_token: result.refresh_token,
      };
    }

    return result;
  } catch (error) {
    console.log("Apple sign in error:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Apple sign in failed"
    );
  }
});

// Process OAuth callback action
export const processOAuthCallbackAction = createAsyncThunk<
  { user: User; needsProfile: boolean; isNewUser: boolean },
  void,
  { rejectValue: string }
>("auth/processOAuthCallback", async (_, { rejectWithValue }) => {
  try {
    // Add timeout to prevent infinite processing
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("OAuth callback timeout")), 5000);
    });

    const result = await Promise.race([processOAuthCallback(), timeoutPromise]);

    return result;
  } catch (error) {
    console.log("Process OAuth callback error:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to process OAuth callback"
    );
  }
});

// Check if email already exists in database
export const checkEmailExists = createAsyncThunk<
  { exists: boolean },
  { email: string },
  { rejectValue: string }
>("auth/checkEmailExists", async ({ email }, { rejectWithValue }) => {
  try {
    console.log("Checking if email exists:", email);

    // Check in users table first
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("id, email")
      .eq("email", email)
      .single();

    if (userError && userError.code !== "PGRST116") {
      console.log("Error checking users table:", userError);
      return rejectWithValue("Failed to check if email exists");
    }

    if (userData) {
      console.log("Email found in users table:", userData);
      return { exists: true };
    }

    // Also check in auth.users (Supabase auth table) - this requires admin access
    // For now, we'll rely on the users table check and let Supabase auth handle duplicates
    console.log(
      "Skipping auth table check - will rely on Supabase auth error handling"
    );

    console.log("Email does not exist, proceeding with signup");
    return { exists: false };
  } catch (error) {
    console.log("Error in checkEmailExists:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to check if email exists"
    );
  }
});

// Check if phone already exists in database
export const checkPhoneExists = createAsyncThunk<
  { exists: boolean },
  { phone: string },
  { rejectValue: string }
>("auth/checkPhoneExists", async ({ phone }, { rejectWithValue }) => {
  try {
    console.log("Checking if phone exists:", phone);

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("id, phone, status")
      .eq("phone", phone)
      .neq("status", "deleted")
      .maybeSingle();

    if (userError && userError.code !== "PGRST116") {
      console.log("Error checking users table:", userError);
      return rejectWithValue("Failed to check if phone number exists");
    }

    if (userData) {
      console.log("Phone found in users table:", userData);
      return { exists: true };
    }

    console.log("Phone does not exist, proceeding with signup");
    return { exists: false };
  } catch (error) {
    console.log("Error in checkPhoneExists:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to check if phone number exists"
    );
  }
});

// Signup action
export const signup = createAsyncThunk<
  SignupResponse,
  SignupCredentials,
  { rejectValue: string }
>("auth/signup", async ({ email, password }, { rejectWithValue }) => {
  try {
    console.log("signup data", email, password);

    // First check if email already exists in our database
    const { data: emailCheck, error: emailCheckError } = await supabase
      .from("users")
      .select("id, email")
      .eq("email", email)
      .single();

    if (emailCheckError && emailCheckError.code !== "PGRST116") {
      console.log("Error checking email in database:", emailCheckError);
      return rejectWithValue("Failed to check if email already exists");
    }

    if (emailCheck) {
      console.log("Email already exists in database:", emailCheck);
      return rejectWithValue(
        "This email is already registered. Please try logging in instead."
      );
    }

    // Try to sign up - Supabase will return an error if user already exists
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    console.log("signup data", data);
    console.log("signup error", error);

    if (error) {
      // Check for specific error messages that indicate user already exists
      const errorMessage = error.message.toLowerCase();
      if (
        errorMessage.includes("user already registered") ||
        errorMessage.includes("already exists") ||
        errorMessage.includes("already registered") ||
        errorMessage.includes("duplicate key") ||
        errorMessage.includes("already been registered") ||
        errorMessage.includes("user already exists") ||
        errorMessage.includes("email already in use") ||
        errorMessage.includes("already in use") ||
        errorMessage.includes("duplicate") ||
        errorMessage.includes("conflict") ||
        errorMessage.includes("user already exists")
      ) {
        return rejectWithValue(
          "This email is already registered. Please try logging in instead."
        );
      }
      return rejectWithValue(error.message);
    }

    // Check if user needs email verification
    if (data.user && !data.user.email_confirmed_at) {
      console.log("User needs verification, returning:", {
        user: data.user,
        needsVerification: true,
      });
      return {
        user: data.user,
        needsVerification: true,
      };
    }

    console.log("User doesn't need verification, returning:", {
      user: data.user,
      needsVerification: false,
    });
    return {
      user: data.user!,
      needsVerification: false,
    };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Signup failed"
    );
  }
});

// Check user profile action
export const checkUserProfile = createAsyncThunk<
  { exists: boolean; user?: User },
  void,
  { rejectValue: string }
>("auth/checkUserProfile", async (_, { rejectWithValue }) => {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return rejectWithValue("Failed to get user information");
    }

    // Email verification no longer required. Allow profile creation for phone OTP users.
    // If you still want to enforce verification for email-provider accounts, uncomment below:
    // const provider = (user.app_metadata as any)?.provider;
    // if (provider !== "phone" && !user.email_confirmed_at) {
    //   return rejectWithValue("Please verify your email first");
    // }

    // Check if user profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("id", user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      // PGRST116 means no rows found, which is expected for new users
      return rejectWithValue("Failed to check user profile");
    }

    return {
      exists: !!existingProfile,
      user: user,
    };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to check user profile"
    );
  }
});

// Login action
export const login = createAsyncThunk<
  { user: User; needsProfile: boolean },
  LoginCredentials,
  { rejectValue: string }
>("auth/login", async ({ email, password }, { rejectWithValue, dispatch }) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      // Check if the error is due to unverified email
      if (
        error.message.includes("Email not confirmed") ||
        error.message.includes("not verified")
      ) {
        return rejectWithValue("Please verify your email before logging in");
      }
      return rejectWithValue(error.message);
    }

    if (!data.user) {
      return rejectWithValue("Login failed - no user data returned");
    }

    // Check if user is verified
    if (!data.user.email_confirmed_at) {
      return rejectWithValue("Please verify your email before logging in");
    }

    // Check if user profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("id", data.user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      // PGRST116 means no rows found, which is expected for new users
      return rejectWithValue("Failed to check user profile");
    }

    const needsProfile = !existingProfile;

    // Store credentials for biometric login in both AsyncStorage and Redux
    await storeCredentials(email, password);
    dispatch(storeCredentialsAction({ email, password }));

    // Automatically setup biometric authentication after successful login (only if available)
    try {
      console.log("🔐 Checking biometric availability...");
      const isBiometricAvailable = await import(
        "../services/biometricAuth"
      ).then((module) => module.isBiometricAvailable());

      if (isBiometricAvailable) {
        console.log("🔐 Auto-setting up biometric authentication...");
        const biometricResult = await setupBiometricAuth(
          data.user.id,
          data.user.email || ""
        );
        if (biometricResult.success) {
          console.log("🔐 Biometric authentication auto-enabled");
        } else {
          console.log("🔐 Biometric setup failed:", biometricResult.error);
        }
      } else {
        console.log("🔐 Biometric authentication not available on this device");
      }
    } catch (error) {
      console.log("🔐 Auto biometric setup failed:", error);
      // Don't fail the login if biometric setup fails
    }

    return {
      user: data.user,
      needsProfile,
    };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Login failed"
    );
  }
});

// Logout action
export const logout = createAsyncThunk<void, void, { rejectValue: string }>(
  "auth/logout",
  async (_, { rejectWithValue, dispatch, getState }) => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return rejectWithValue(error.message);
      }

      // Clear user data but keep stored credentials for biometric login
      await clearUserDataKeepCredentials();

      // Debug: Check Redux state after logout
      const state = getState() as any;
      console.log("🔐 Logout - Redux state after logout:", {
        storedCredentials: state.auth.storedCredentials,
        isAuthenticated: state.auth.isAuthenticated,
        user: state.auth.user,
      });

      console.log(
        "🔐 Logged out - keeping stored credentials for biometric login"
      );
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Logout failed"
      );
    }
  }
);

// Complete logout action - clears everything including credentials
export const completeLogout = createAsyncThunk<
  void,
  void,
  { rejectValue: string }
>("auth/completeLogout", async (_, { rejectWithValue, dispatch }) => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return rejectWithValue(error.message);
    }

    // Clear everything including stored credentials
    await clearStoredCredentials();
    await clearUserDataKeepCredentials();
    dispatch(clearStoredCredentialsAction());
    console.log("🔐 Complete logout - cleared all data including credentials");
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Complete logout failed"
    );
  }
});

// Get current session action
export const getCurrentSession = createAsyncThunk<
  { user: User; needsProfile: boolean } | null,
  void,
  { rejectValue: string }
>("auth/getCurrentSession", async (_, { rejectWithValue }) => {
  try {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      return rejectWithValue(error.message);
    }

    if (!session?.user) {
      return null;
    }

    // Email/password users must confirm email. Phone OTP users use phone_confirmed_at.
    const isPhoneUser = Boolean(session.user.phone);
    if (!isPhoneUser && !session.user.email_confirmed_at) {
      return rejectWithValue("Please verify your email first");
    }

    // Check if user profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("id", session.user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      // PGRST116 means no rows found, which is expected for new users
      return rejectWithValue("Failed to check user profile");
    }

    const needsProfile = !existingProfile;

    return {
      user: session.user,
      needsProfile,
    };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to get session"
    );
  }
});

// Fetch user profile action
export const fetchUserProfile = createAsyncThunk<
  UserProfile,
  void,
  { rejectValue: string }
>("auth/fetchUserProfile", async (_, { rejectWithValue, getState }) => {
  try {
    const user = await resolveAuthenticatedUser(
      getState as () => { auth?: { user?: User | null; isGuest?: boolean } },
    );

    if (!user) {
      return rejectWithValue("User not authenticated");
    }

    const profileQuery = supabase
      .from("users")
      .select("*")
      .eq("id", user.id)
      .single();

    const timeoutMs = 8000;
    const { data: profile, error: profileError } = await Promise.race([
      profileQuery,
      new Promise<{ data: null; error: { message: string } }>((resolve) =>
        setTimeout(
          () =>
            resolve({
              data: null,
              error: { message: "Profile fetch timed out" },
            }),
          timeoutMs,
        ),
      ),
    ]);

    if (profileError || !profile) {
      return rejectWithValue(
        profileError?.message || "Failed to fetch user profile",
      );
    }

    return profile;
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch user profile",
    );
  }
});

// Create user profile action
export const createUserProfile = createAsyncThunk<
  UserProfile,
  CreateProfileCredentials,
  { rejectValue: string }
>("auth/createUserProfile", async (credentials, { rejectWithValue, getState }) => {
  try {
    const user = await resolveAuthenticatedUser(
      getState as () => { auth?: { user?: User | null; isGuest?: boolean } },
    );

    if (!user) {
      return rejectWithValue("User not authenticated");
    }

    // Require email verification only for email/password users.
    // Phone OTP users do not have email_confirmed_at and should be allowed.
    const provider = (user.app_metadata as any)?.provider;
    if (provider === "email" && !user.email_confirmed_at) {
      return rejectWithValue("Please verify your email first");
    }

    // Check if profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id, user_type")
      .eq("id", user.id)
      .single();

    // Check for duplicate phone number if phone is provided (ignore soft-deleted)
    if (credentials.phone) {
      const { data: phoneCheck, error: phoneCheckError } = await supabase
        .from("users")
        .select("id, phone")
        .eq("phone", credentials.phone)
        .neq("status", "deleted")
        .maybeSingle();

      if (phoneCheckError && phoneCheckError.code !== "PGRST116") {
        console.log("Error checking phone in database:", phoneCheckError);
        return rejectWithValue(
          "Failed to check if phone number already exists"
        );
      }

      // If phone exists, check if it belongs to a different user
      if (phoneCheck) {
        const isNewProfile = checkError && checkError.code === "PGRST116";
        const belongsToDifferentUser = phoneCheck.id !== user.id;

        // Reject if: (new profile and phone exists) OR (updating and phone belongs to different user)
        if (isNewProfile || belongsToDifferentUser) {
          console.log("Phone number already exists in database:", phoneCheck);
          return rejectWithValue(
            "This phone number is already registered. Please use a different phone number or try logging in instead."
          );
        }
      }
    }

    // Build profile data
    const profileData: any = {
      id: user.id,
      name: credentials.name,
      phone: credentials.phone,
      address: credentials.address,
      is_client: credentials.is_client,
      user_type: credentials.user_type,
    };

    // Only include email if we actually have one (email users).
    if (credentials.email || user.email) {
      profileData.email = credentials.email || user.email;
    }

    // Add optional fields if provided
    if (credentials.city !== undefined) profileData.city = credentials.city;
    if (credentials.country !== undefined)
      profileData.country = credentials.country;
    if (credentials.personal_address !== undefined)
      profileData.personal_address = credentials.personal_address;
    if (credentials.pincode !== undefined)
      profileData.pincode = credentials.pincode;

    // Add merchant specific fields if provided
    if (credentials.store_name) profileData.store_name = credentials.store_name;
    if (credentials.business_type)
      profileData.business_type = credentials.business_type;
    if (credentials.trade_license !== undefined)
      profileData.trade_license = credentials.trade_license;
    if (credentials.vat_number !== undefined)
      profileData.vat_number = credentials.vat_number;
    if (credentials.bank_account_details !== undefined)
      profileData.bank_account_details = credentials.bank_account_details;

    // Add individual bank account fields
    if (credentials.bank_account_number !== undefined)
      profileData.bank_account_number = credentials.bank_account_number;
    if (credentials.bank_account_name !== undefined)
      profileData.bank_account_name = credentials.bank_account_name;
    if (credentials.bank_name !== undefined)
      profileData.bank_name = credentials.bank_name;
    if (credentials.bank_address !== undefined)
      profileData.bank_address = credentials.bank_address;
    if (credentials.bank_ifsc_code !== undefined)
      profileData.bank_ifsc_code = credentials.bank_ifsc_code;

    if (credentials.business_latitude !== undefined)
      profileData.business_latitude = credentials.business_latitude;
    if (credentials.business_longitude !== undefined)
      profileData.business_longitude = credentials.business_longitude;

    let newProfile;
    let profileError;

    // Use UPSERT: Insert if doesn't exist, Update if exists
    // This allows merchant registration to update existing profiles with merchant fields
    if (checkError && checkError.code === "PGRST116") {
      // Profile doesn't exist, insert new
      const { data, error } = await supabase
        .from("users")
        .insert(profileData)
        .select()
        .single();
      newProfile = data;
      profileError = error;
    } else if (existingProfile) {
      // Profile exists, update it (especially important for merchant registration)
      // Only update fields that are provided (don't overwrite with undefined)
      const updateData: any = {};
      Object.keys(profileData).forEach((key) => {
        if (profileData[key] !== undefined) {
          updateData[key] = profileData[key];
        }
      });

      const { data, error } = await supabase
        .from("users")
        .update(updateData)
        .eq("id", user.id)
        .select()
        .single();
      newProfile = data;
      profileError = error;
    } else {
      // Unexpected error checking profile
      return rejectWithValue("Failed to check existing profile");
    }

    if (profileError) {
      console.log("Create/Update profile error:", profileError);

      // Handle unique constraint violations
      if (
        profileError.code === "23505" || // PostgreSQL unique violation
        profileError.message?.toLowerCase().includes("unique") ||
        profileError.message?.toLowerCase().includes("duplicate")
      ) {
        if (profileError.message?.toLowerCase().includes("phone")) {
          return rejectWithValue(
            "This phone number is already registered. Please use a different phone number."
          );
        }
        if (profileError.message?.toLowerCase().includes("email")) {
          return rejectWithValue(
            "This email is already registered. Please use a different email or try logging in instead."
          );
        }
        return rejectWithValue(
          "An account with this information already exists. Please use different credentials."
        );
      }

      return rejectWithValue(
        profileError.message || "Failed to create/update user profile"
      );
    }

    return newProfile;
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to create user profile"
    );
  }
});

// Update user profile action
export const updateUserProfile = createAsyncThunk<
  UserProfile,
  UpdateProfileCredentials,
  { rejectValue: string }
>("auth/updateUserProfile", async (credentials, { rejectWithValue, getState }) => {
  try {
    console.log("updateUserProfile called with credentials:", credentials);

    const user = await resolveAuthenticatedUser(
      getState as () => { auth?: { user?: User | null; isGuest?: boolean } },
    );

    if (!user) {
      return rejectWithValue("User not authenticated");
    }

    console.log("Updating user profile for user ID:", user.id);
    console.log("Update data:", credentials);

    // Check for duplicate phone number if phone is being updated
    if (credentials.phone) {
      const { data: phoneCheck, error: phoneCheckError } = await supabase
        .from("users")
        .select("id, phone")
        .eq("phone", credentials.phone)
        .maybeSingle();

      if (phoneCheckError && phoneCheckError.code !== "PGRST116") {
        console.log("Error checking phone in database:", phoneCheckError);
        return rejectWithValue(
          "Failed to check if phone number already exists"
        );
      }

      // If phone exists and belongs to a different user, reject the update
      if (phoneCheck && phoneCheck.id !== user.id) {
        console.log(
          "Phone number already exists for different user:",
          phoneCheck
        );
        return rejectWithValue(
          "This phone number is already registered to another account. Please use a different phone number."
        );
      }
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from("users")
      .update(credentials)
      .eq("id", user.id)
      .select()
      .single();

    if (updateError) {
      console.error("Supabase update error:", updateError);

      // Handle unique constraint violations
      if (
        updateError.code === "23505" || // PostgreSQL unique violation
        updateError.message?.toLowerCase().includes("unique") ||
        updateError.message?.toLowerCase().includes("duplicate")
      ) {
        if (updateError.message?.toLowerCase().includes("phone")) {
          return rejectWithValue(
            "This phone number is already registered to another account. Please use a different phone number."
          );
        }
        if (updateError.message?.toLowerCase().includes("email")) {
          return rejectWithValue(
            "This email is already registered to another account. Please use a different email."
          );
        }
        return rejectWithValue(
          "The updated information conflicts with an existing account. Please use different credentials."
        );
      }

      return rejectWithValue("Failed to update user profile");
    }

    return updatedProfile;
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to update user profile"
    );
  }
});

// Delete user profile action
export const deleteUserProfile = createAsyncThunk<
  void,
  void,
  { rejectValue: string }
>("auth/deleteUserProfile", async (_, { rejectWithValue }) => {
  try {
    const { softDeleteCustomerAccount } = await import(
      "../utils/customerAccountDeletion"
    );
    await softDeleteCustomerAccount();
  } catch (error: any) {
    if (error?.payload?.error === "active_orders") {
      return rejectWithValue(
        "You have active orders. Complete or cancel them before deleting your account.",
      );
    }
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to delete user profile",
    );
  }
});

// Check if user has profile action
export const checkUserHasProfile = createAsyncThunk<
  boolean,
  void,
  { rejectValue: string }
>("auth/checkUserHasProfile", async (_, { rejectWithValue, getState }) => {
  try {
    const user = await resolveAuthenticatedUser(
      getState as () => { auth?: { user?: User | null; isGuest?: boolean } },
    );

    if (!user) {
      return rejectWithValue("User not authenticated");
    }

    // Check if profile exists
    const { data: profile, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("id", user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      return rejectWithValue("Failed to check user profile");
    }

    return !!profile;
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to check user profile"
    );
  }
});

// Save product action
export const saveProduct = createAsyncThunk<
  { saved_product_ids: string[] },
  { productId: string },
  { rejectValue: string }
>("auth/saveProduct", async ({ productId }, { rejectWithValue }) => {
  try {
    console.log("🔥 saveProduct called with productId:", productId);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    console.log("🔥 Current user:", user?.id, "Error:", userError?.message);

    if (userError || !user) {
      console.log("🔥 User not authenticated, returning error");
      return rejectWithValue("User not authenticated");
    }

    // Get current saved products
    console.log("🔥 Fetching current saved products for user:", user.id);
    const { data: currentUser, error: fetchError } = await supabase
      .from("users")
      .select("saved_product_ids")
      .eq("id", user.id)
      .single();

    console.log("🔥 Current user data:", currentUser);
    console.log("🔥 Fetch error:", fetchError?.message);

    if (fetchError) {
      console.log("🔥 Failed to fetch user data:", fetchError.message);
      return rejectWithValue("Failed to fetch user data");
    }

    const currentSavedIds = currentUser.saved_product_ids || [];
    console.log("🔥 Current saved IDs:", currentSavedIds);

    // Check if product is already saved
    if (currentSavedIds.includes(productId)) {
      console.log("🔥 Product already saved, returning error");
      return rejectWithValue("Product is already saved");
    }

    // Add product to saved list
    const updatedSavedIds = [...currentSavedIds, productId];
    console.log("🔥 Updated saved IDs:", updatedSavedIds);

    // Update user's saved products
    console.log("🔥 Updating user saved products in database");
    const { data: updatedUser, error: updateError } = await supabase
      .from("users")
      .update({ saved_product_ids: updatedSavedIds })
      .eq("id", user.id)
      .select("saved_product_ids")
      .single();

    console.log("🔥 Update result:", updatedUser);
    console.log("🔥 Update error:", updateError?.message);

    if (updateError) {
      console.log("🔥 Failed to save product:", updateError.message);
      return rejectWithValue("Failed to save product");
    }

    console.log(
      "🔥 Successfully saved product, returning:",
      updatedUser.saved_product_ids
    );
    return { saved_product_ids: updatedUser.saved_product_ids };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to save product"
    );
  }
});

// Unsave product action
export const unsaveProduct = createAsyncThunk<
  { saved_product_ids: string[] },
  { productId: string },
  { rejectValue: string }
>("auth/unsaveProduct", async ({ productId }, { rejectWithValue }) => {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return rejectWithValue("User not authenticated");
    }

    // Get current saved products
    const { data: currentUser, error: fetchError } = await supabase
      .from("users")
      .select("saved_product_ids")
      .eq("id", user.id)
      .single();

    if (fetchError) {
      return rejectWithValue("Failed to fetch user data");
    }

    const currentSavedIds = currentUser.saved_product_ids || [];

    // Check if product is saved
    if (!currentSavedIds.includes(productId)) {
      return rejectWithValue("Product is not saved");
    }

    // Remove product from saved list
    const updatedSavedIds = currentSavedIds.filter(
      (id: string) => id !== productId
    );

    // Update user's saved products
    const { data: updatedUser, error: updateError } = await supabase
      .from("users")
      .update({ saved_product_ids: updatedSavedIds })
      .eq("id", user.id)
      .select("saved_product_ids")
      .single();

    if (updateError) {
      return rejectWithValue("Failed to unsave product");
    }

    return { saved_product_ids: updatedUser.saved_product_ids };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to unsave product"
    );
  }
});

// Fetch saved products action
export const fetchSavedProducts = createAsyncThunk<
  string[],
  void,
  { rejectValue: string }
>("auth/fetchSavedProducts", async (_, { rejectWithValue }) => {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return rejectWithValue("User not authenticated");
    }

    // Get user's saved product IDs
    const { data: userData, error: fetchError } = await supabase
      .from("users")
      .select("saved_product_ids")
      .eq("id", user.id)
      .single();

    if (fetchError) {
      return rejectWithValue("Failed to fetch saved products");
    }

    return userData.saved_product_ids || [];
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch saved products"
    );
  }
});

// Forgot password action - Send password reset email
export const forgotPassword = createAsyncThunk<
  { success: boolean; message: string },
  { email: string },
  { rejectValue: string }
>("auth/forgotPassword", async ({ email }, { rejectWithValue }) => {
  try {
    console.log("Forgot password request for email:", email);

    // Send password reset email using Supabase's default flow
    // Supabase will handle the user existence check internally
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // Redirect to the Vercel web app for password reset
      redirectTo:
        "https://instyle-password-reset-web-tumb.vercel.app/reset-password",
    });

    if (error) {
      console.log("Password reset error:", error);
      return rejectWithValue(error.message);
    }

    console.log("Password reset email sent successfully");
    return {
      success: true,
      message:
        "Password reset email sent successfully. Please check your inbox and click the link to reset your password.",
    };
  } catch (error) {
    console.log("Forgot password exception:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to send password reset email"
    );
  }
});

// Login with tokens action (for password reset flow)
export const loginWithTokens = createAsyncThunk<
  { user: User; needsProfile: boolean },
  { access_token: string; refresh_token: string },
  { rejectValue: string }
>(
  "auth/loginWithTokens",
  async ({ access_token, refresh_token }, { rejectWithValue }) => {
    try {
      console.log("Logging in with tokens");

      // Set the session with the tokens
      const { error: setSessionError } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (setSessionError) {
        console.log("Set session error:", setSessionError);
        return rejectWithValue(setSessionError.message);
      }

      // Refresh the session to get the latest user data
      const {
        data: { session },
        error: refreshError,
      } = await supabase.auth.refreshSession();

      if (refreshError || !session?.user) {
        console.log("Refresh session error:", refreshError);
        return rejectWithValue("Failed to refresh session");
      }

      console.log(
        "Successfully logged in with tokens for user:",
        session.user.id
      );

      // Check if user profile already exists
      const { data: existingProfile, error: checkError } = await supabase
        .from("users")
        .select("id")
        .eq("id", session.user.id)
        .single();

      if (checkError && checkError.code !== "PGRST116") {
        // PGRST116 means no rows found, which is expected for new users
        return rejectWithValue("Failed to check user profile");
      }

      const needsProfile = !existingProfile;

      return {
        user: session.user,
        needsProfile,
      };
    } catch (error) {
      console.log("Login with tokens exception:", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to login with tokens"
      );
    }
  }
);

// Update password action (for password reset flow)
export const updatePassword = createAsyncThunk<
  { success: boolean; message: string },
  { newPassword: string },
  { rejectValue: string }
>("auth/updatePassword", async ({ newPassword }, { rejectWithValue }) => {
  try {
    console.log("🔧 updatePassword action started");
    console.log("🔧 New password length:", newPassword.length);

    // First check if we have a session
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    console.log("🔧 Session check in updatePassword:", {
      session: !!session,
      sessionError: sessionError?.message,
      userId: session?.user?.id,
    });

    if (sessionError) {
      console.log("🔧 Session error in updatePassword:", sessionError.message);
      return rejectWithValue(`Session error: ${sessionError.message}`);
    }

    if (!session) {
      console.log("🔧 No session found in updatePassword");
      return rejectWithValue(
        "No active session found. Please request a new password reset."
      );
    }

    console.log("🔧 Calling supabase.auth.updateUser...");
    // Update password using Supabase
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      console.log("🔧 Password update error:", error);
      return rejectWithValue(error.message);
    }

    console.log("🔧 Password updated successfully");
    return {
      success: true,
      message:
        "Password updated successfully. You can now login with your new password.",
    };
  } catch (error) {
    console.log("🔧 Password update exception:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to update password"
    );
  }
});

// Biometric Authentication Actions

/**
 * Setup biometric authentication for the current user
 */
export const setupBiometricAuthAction = createAsyncThunk<
  BiometricSetupResult,
  { userId: string; userEmail: string },
  { rejectValue: string }
>("auth/setupBiometric", async ({ userId, userEmail }, { rejectWithValue }) => {
  try {
    console.log("🔐 Setting up biometric authentication...");
    const result = await setupBiometricAuth(userId, userEmail);

    if (!result.success) {
      return rejectWithValue(
        result.error || "Failed to setup biometric authentication"
      );
    }

    console.log("🔐 Biometric authentication setup successful");
    return result;
  } catch (error) {
    console.log("🔐 Biometric setup exception:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to setup biometric authentication"
    );
  }
});

/**
 * Authenticate using biometric
 */
export const biometricLoginAction = createAsyncThunk<
  { user: User; needsProfile: boolean; isNewUser: boolean },
  void,
  { rejectValue: string; state: any }
>("auth/biometricLogin", async (_, { rejectWithValue, getState }) => {
  try {
    console.log("🔐 Starting biometric authentication...");

    // Get stored credentials from AsyncStorage first, then Redux state as fallback
    let storedCredentials = await getStoredCredentials();

    if (!storedCredentials) {
      // Fallback to Redux state
      const state = getState();
      storedCredentials = state.auth.storedCredentials;

      console.log("🔐 Biometric login - Fallback to Redux state:", {
        storedCredentials,
        isAuthenticated: state.auth.isAuthenticated,
        user: state.auth.user,
      });
    } else {
      console.log("🔐 Biometric login - Found credentials in AsyncStorage");
    }

    if (!storedCredentials) {
      console.log(
        "🔐 No stored credentials found in AsyncStorage or Redux state"
      );
      return rejectWithValue(
        "To enable fingerprint. Please login with email/password first."
      );
    }

    console.log("🔐 Using stored credentials for biometric login");

    // Authenticate with biometric first
    const biometricResult = await authenticateWithBiometric();

    if (!biometricResult.success) {
      return rejectWithValue(
        biometricResult.error || "Biometric authentication failed"
      );
    }

    // Use stored credentials to login
    const { data, error } = await supabase.auth.signInWithPassword({
      email: storedCredentials.email,
      password: storedCredentials.password,
    });

    if (error) {
      console.log("🔐 Login with stored credentials failed:", error);
      return rejectWithValue(error.message);
    }

    if (!data.user) {
      return rejectWithValue("Login failed - no user data returned");
    }

    // Check if user is verified
    if (!data.user.email_confirmed_at) {
      return rejectWithValue("Please verify your email before logging in");
    }

    // Check if user profile already exists
    const { data: existingProfile, error: checkError } = await supabase
      .from("users")
      .select("id, email, name, user_type")
      .eq("id", data.user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      console.log("Error checking user profile:", checkError);
      return rejectWithValue("Failed to check user profile");
    }

    const needsProfile = !existingProfile;
    const isNewUser = needsProfile;

    console.log("🔐 Biometric authentication successful");
    return {
      user: data.user,
      needsProfile,
      isNewUser,
    };
  } catch (error) {
    console.log("🔐 Biometric authentication exception:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Biometric authentication failed"
    );
  }
});

/**
 * Disable biometric authentication
 */
export const disableBiometricAuthAction = createAsyncThunk<
  BiometricSetupResult,
  string,
  { rejectValue: string }
>("auth/disableBiometric", async (userId, { rejectWithValue }) => {
  try {
    console.log("🔐 Disabling biometric authentication...");
    const result = await disableBiometricAuth(userId);

    if (!result.success) {
      return rejectWithValue(
        result.error || "Failed to disable biometric authentication"
      );
    }

    console.log("🔐 Biometric authentication disabled successfully");
    return result;
  } catch (error) {
    console.log("🔐 Biometric disable exception:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to disable biometric authentication"
    );
  }
});

/**
 * Check if biometric is enabled
 */
export const checkBiometricStatusAction = createAsyncThunk<
  boolean,
  void,
  { rejectValue: string }
>("auth/checkBiometricStatus", async (_, { rejectWithValue }) => {
  try {
    console.log("🔐 Checking biometric status...");

    // First check if biometric is available on the device
    const isAvailable = await isBiometricAvailable();
    if (!isAvailable) {
      console.log("🔐 Biometric not available on device");
      return false;
    }

    const isEnabled = await isBiometricEnabled();
    console.log("🔐 Biometric status:", isEnabled);
    return isEnabled;
  } catch (error) {
    console.log("🔐 Biometric status check exception:", error);
    // Return false instead of rejecting to allow login without biometric
    return false;
  }
});

// Phone Authentication Actions

/**
 * Send OTP to phone number
 */
export const sendPhoneOTP = createAsyncThunk<
  { success: boolean; message: string },
  PhoneOTPCredentials,
  { rejectValue: string }
>("auth/sendPhoneOTP", async ({ phone }, { rejectWithValue }) => {
  try {
    console.log("Sending OTP to phone:", phone);

    // Send OTP using Supabase
    const { error } = await supabase.auth.signInWithOtp({
      phone: phone,
    });

    if (error) {
      console.log("Send OTP error:", error);
      const errorMessage = error.message.toLowerCase();
      if (
        errorMessage.includes("already exists") ||
        errorMessage.includes("already registered") ||
        errorMessage.includes("already in use") ||
        errorMessage.includes("duplicate") ||
        errorMessage.includes("conflict")
      ) {
        return rejectWithValue(
          "This phone number is already registered. Please try logging in instead."
        );
      }
      return rejectWithValue(error.message);
    }

    console.log("OTP sent successfully to:", phone);
    return {
      success: true,
      message: `OTP sent to ${phone}`,
    };
  } catch (error) {
    console.log("Send OTP exception:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to send OTP"
    );
  }
});

/**
 * Verify OTP and complete authentication
 */
export const verifyPhoneOTP = createAsyncThunk<
  {
    user: User;
    needsProfile: boolean;
    isNewUser: boolean;
    phone: string;
    deletedAccountOffer: "restore" | "fresh" | null;
  },
  VerifyOTPCredentials,
  { rejectValue: string }
>(
  "auth/verifyPhoneOTP",
  async ({ phone, token }, { rejectWithValue, dispatch }) => {
    try {
      console.log("Verifying OTP for phone:", phone);

      // Verify OTP using Supabase
      const { data, error } = await supabase.auth.verifyOtp({
        phone: phone,
        token: token,
        type: "sms",
      });

      if (error) {
        console.log("Verify OTP error:", error);
        return rejectWithValue(error.message);
      }

      if (!data.user) {
        return rejectWithValue(
          "OTP verification failed - no user data returned"
        );
      }

      // Ensure the session is persisted locally (critical for phone OTP → profile form).
      if (data.session?.access_token && data.session?.refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionError) {
          console.warn(
            "Failed to persist OTP session locally:",
            sessionError.message,
          );
        }
      } else {
        console.warn("OTP verified but no session returned from Supabase");
      }

      console.log("OTP verified successfully for user:", data.user.id);

      // Check if user profile already exists.
      // Do NOT select deletion_grace_ends_at here — that column is not on prod yet
      // (migration 20261111_users_soft_delete) and caused "Failed to check user profile"
      // after a successful OTP. Soft-delete restore can be re-enabled once migrated.
      let existingProfile: {
        id: string;
        status?: string | null;
        deletion_grace_ends_at?: string | null;
      } | null = null;

      const { data: profileRow, error: checkError } = await supabase
        .from("users")
        .select("id, status")
        .eq("id", data.user.id)
        .maybeSingle();

      if (checkError && checkError.code !== "PGRST116") {
        console.warn(
          "Profile check failed after OTP; continuing without profile:",
          checkError.message,
          checkError.code,
        );
        existingProfile = null;
      } else {
        existingProfile = profileRow;
      }

      const { getDeletedAccountOffer } = await import(
        "../utils/customerAccountDeletion"
      );
      const deletedAccountOffer = getDeletedAccountOffer(existingProfile);

      // Soft-deleted: treat as existing profile until restore/fresh resolves
      const needsProfile = !existingProfile;
      const isNewUser = needsProfile;

      // Store phone credentials for biometric login (non-blocking)
      storeCredentials(phone, "").catch((err) =>
        console.log("Failed to store credentials:", err)
      );
      dispatch(storeCredentialsAction({ email: phone, password: "" }));

      // Automatically setup biometric authentication after successful login (non-blocking)
      // Fire and forget - don't block OTP verification response
      (async () => {
        try {
          console.log("🔐 Checking biometric availability for phone auth...");
          const isBiometricAvailable = await import(
            "../services/biometricAuth"
          ).then((module) => module.isBiometricAvailable());

          if (isBiometricAvailable && data.user) {
            console.log(
              "🔐 Auto-setting up biometric authentication for phone..."
            );
            const biometricResult = await setupBiometricAuth(
              data.user.id,
              phone
            );
            if (biometricResult.success) {
              console.log("🔐 Biometric authentication auto-enabled for phone");
            } else {
              console.log("🔐 Biometric setup failed:", biometricResult.error);
            }
          } else {
            console.log(
              "🔐 Biometric authentication not available on this device"
            );
          }
        } catch (error) {
          console.log("🔐 Auto biometric setup failed:", error);
          // Don't fail the login if biometric setup fails
        }
      })();

      return {
        user: data.user,
        needsProfile,
        isNewUser,
        phone: phone, // Include phone number in return
        deletedAccountOffer,
      };
    } catch (error) {
      console.log("Verify OTP exception:", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to verify OTP"
      );
    }
  }
);

/** Reactivate soft-deleted account within grace period. */
export const restoreDeletedCustomerAccount = createAsyncThunk<
  { success: boolean },
  void,
  { rejectValue: string }
>("auth/restoreDeletedCustomerAccount", async (_, { rejectWithValue, dispatch }) => {
  try {
    const { restoreCustomerAccount } = await import(
      "../utils/customerAccountDeletion"
    );
    await restoreCustomerAccount();
    await dispatch(fetchUserProfile());
    return { success: true };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to restore account",
    );
  }
});

/** Decline restore / past grace: archive old PII and reset live profile. */
export const startFreshCustomerProfile = createAsyncThunk<
  { success: boolean },
  void,
  { rejectValue: string }
>("auth/startFreshCustomerProfile", async (_, { rejectWithValue, dispatch }) => {
  try {
    const { startFreshCustomerAccount } = await import(
      "../utils/customerAccountDeletion"
    );
    await startFreshCustomerAccount();
    await dispatch(fetchUserProfile());
    return { success: true };
  } catch (error) {
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to start a fresh account",
    );
  }
});

/**
 * Signup with phone number (creates new account)
 */
export const signupWithPhone = createAsyncThunk<
  { success: boolean; message: string },
  PhoneOTPCredentials,
  { rejectValue: string }
>("auth/signupWithPhone", async ({ phone }, { rejectWithValue }) => {
  try {
    console.log("Signing up with phone:", phone);

    // For phone signup, we use the same OTP flow as login
    // Supabase automatically creates the user if they don't exist
    const { error } = await supabase.auth.signInWithOtp({
      phone: phone,
    });

    if (error) {
      console.log("Phone signup error:", error);
      const errorMessage = error.message.toLowerCase();
      if (
        errorMessage.includes("already exists") ||
        errorMessage.includes("already registered") ||
        errorMessage.includes("already in use") ||
        errorMessage.includes("duplicate") ||
        errorMessage.includes("conflict")
      ) {
        return rejectWithValue(
          "This phone number is already registered. Please try logging in instead."
        );
      }
      return rejectWithValue(error.message);
    }

    console.log("Phone signup OTP sent successfully to:", phone);
    return {
      success: true,
      message: `Signup OTP sent to ${phone}`,
    };
  } catch (error) {
    console.log("Phone signup exception:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to signup with phone"
    );
  }
});
