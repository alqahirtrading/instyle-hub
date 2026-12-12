import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { User } from "@supabase/supabase-js";
import {
  appleSignIn,
  biometricLoginAction,
  checkBiometricStatusAction,
  checkUserHasProfile,
  createUserProfile,
  deleteUserProfile,
  disableBiometricAuthAction,
  fetchSavedProducts,
  fetchUserProfile,
  forgotPassword,
  getCurrentSession,
  googleSignIn,
  login,
  loginWithTokens,
  logout,
  processOAuthCallbackAction,
  restoreDeletedCustomerAccount,
  saveProduct,
  sendPhoneOTP,
  setupBiometricAuthAction,
  signup,
  signupWithPhone,
  startFreshCustomerProfile,
  unsaveProduct,
  updatePassword,
  updateUserProfile,
  verifyPhoneOTP,
} from "../actions/authActions";

// Import UserProfile from types
import { UserProfile } from "../types/auth";

export interface AuthState {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  // Guest browsing state
  isGuest: boolean;
  needsVerification: boolean;
  verificationMessage: string | null;
  needsProfile: boolean;
  profileLoading: boolean;
  profileError: string | null;
  savedProductIds: string[];
  savedProductsLoading: boolean;
  savedProductsError: string | null;
  // Biometric authentication state
  biometricEnabled: boolean;
  biometricLoading: boolean;
  biometricError: string | null;
  // Stored credentials for biometric login
  storedCredentials: {
    email: string;
    password: string;
  } | null;

  // Signup process tracking
  isInSignupProcess: boolean;

  // Phone authentication state
  phoneNumber: string | null;
  otpSent: boolean;
  otpLoading: boolean;
  otpError: string | null;
  /** Soft-deleted account: offer restore within grace, else force fresh */
  deletedAccountOffer: "restore" | "fresh" | null;
}

const initialState: AuthState = {
  user: null,
  userProfile: null,
  loading: false,
  error: null,
  isAuthenticated: false,
  // Guest browsing state
  isGuest: false,
  needsVerification: false,
  verificationMessage: null,
  needsProfile: false,
  profileLoading: false,
  profileError: null,
  savedProductIds: [],
  savedProductsLoading: false,
  savedProductsError: null,
  // Biometric authentication state
  biometricEnabled: false,
  biometricLoading: false,
  biometricError: null,
  // Stored credentials for biometric login
  storedCredentials: null,
  // Signup process tracking
  isInSignupProcess: false,
  // Phone authentication state
  phoneNumber: null,
  otpSent: false,
  otpLoading: false,
  otpError: null,
  deletedAccountOffer: null,
};

function applyGuestSession(state: AuthState) {
  state.isGuest = true;
  state.isAuthenticated = true;
  state.loading = false;
  state.error = null;
  state.needsVerification = false;
  state.verificationMessage = null;
  state.needsProfile = false;
  state.profileError = null;
  state.isInSignupProcess = false;
  state.phoneNumber = null;
  state.otpSent = false;
  state.otpLoading = false;
  state.otpError = null;
  state.deletedAccountOffer = null;
  state.user = {
    id: "guest",
    app_metadata: {},
    user_metadata: { role: "guest" },
    aud: "authenticated",
    created_at: new Date().toISOString(),
    identities: [],
    email: null,
    phone: null,
    role: "authenticated",
    confirmed_at: null,
    last_sign_in_at: null,
    factors: null,
  } as unknown as User;
  state.userProfile = {
    id: "guest-profile",
    email: "guest@local",
    name: "Guest",
    phone: "",
    address: "",
    is_client: true,
    user_type: "customer",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  } as UserProfile;
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User | null>) => {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
      state.error = null;

      // Clear user profile when user is null
      if (!action.payload) {
        state.userProfile = null;
        state.needsProfile = false;
      }
    },
    // Guest mode reducers
    enterGuestMode: (state) => {
      applyGuestSession(state);
    },
    exitGuestMode: (state) => {
      state.isGuest = false;
    },
    setUserProfile: (state, action: PayloadAction<UserProfile | null>) => {
      state.userProfile = action.payload;
      state.needsProfile = !action.payload;
      state.profileError = null;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setProfileLoading: (state, action: PayloadAction<boolean>) => {
      state.profileLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.loading = false;
    },
    setProfileError: (state, action: PayloadAction<string | null>) => {
      state.profileError = action.payload;
      state.profileLoading = false;
    },
    clearError: (state) => {
      state.error = null;
    },
    clearProfileError: (state) => {
      state.profileError = null;
    },
    clearVerification: (state) => {
      state.needsVerification = false;
      state.verificationMessage = null;
    },
    setNeedsProfile: (state, action: PayloadAction<boolean>) => {
      state.needsProfile = action.payload;
    },
    syncUserState: (state) => {
      // Ensure all user-related states are properly synchronized
      state.isAuthenticated = !!state.user;
      if (state.user) {
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      } else {
        state.userProfile = null;
        state.needsProfile = false;
        state.profileError = null;
      }
    },
    clearUserData: (state) => {
      state.user = null;
      state.userProfile = null;
      state.isAuthenticated = false;
      state.isGuest = false;
      state.needsProfile = false;
      state.error = null;
      state.profileError = null;
      state.needsVerification = false;
      state.verificationMessage = null;
      state.deletedAccountOffer = null;
    },
    // Clear user data but keep stored credentials for biometric login
    clearUserDataKeepCredentials: (state) => {
      state.user = null;
      state.userProfile = null;
      state.isAuthenticated = false;
      state.isGuest = false;
      state.needsProfile = false;
      state.error = null;
      state.profileError = null;
      state.needsVerification = false;
      state.verificationMessage = null;
      state.deletedAccountOffer = null;
      // Keep storedCredentials for biometric login
    },
    // Store credentials for biometric login
    storeCredentials: (state, action) => {
      state.storedCredentials = action.payload;
    },
    // Clear stored credentials
    clearStoredCredentials: (state) => {
      state.storedCredentials = null;
    },
    // Set signup process state
    setSignupProcess: (state, action: PayloadAction<boolean>) => {
      state.isInSignupProcess = action.payload;
    },
    // Phone authentication reducers
    setPhoneNumber: (state, action: PayloadAction<string | null>) => {
      state.phoneNumber = action.payload;
    },
    setOtpSent: (state, action: PayloadAction<boolean>) => {
      state.otpSent = action.payload;
    },
    clearOtpError: (state) => {
      state.otpError = null;
    },
    resetPhoneAuth: (state) => {
      state.phoneNumber = null;
      state.otpSent = false;
      state.otpLoading = false;
      state.otpError = null;
    },
  },
  extraReducers: (builder) => {
    // Signup
    builder
      .addCase(signup.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
        state.needsProfile = false;
        state.userProfile = null;
        state.isInSignupProcess = true;
      })
      .addCase(signup.fulfilled, (state, action) => {
        console.log("Signup fulfilled, payload:", action.payload);
        state.loading = false;
        // Exit guest mode on any successful auth-related flow
        state.isGuest = false;
        if (action.payload.needsVerification) {
          console.log("Setting needsVerification to true");
          state.needsVerification = true;
          state.verificationMessage =
            "Email has been sent! Please check your email and click the verification link to complete your registration.";
          state.user = action.payload.user; // Store user data even when verification is needed
          state.userProfile = null;
          state.isAuthenticated = false; // Not authenticated until email is verified
          state.needsProfile = false;
        } else {
          console.log("Setting needsVerification to false");
          state.user = action.payload.user;
          state.isAuthenticated = !!action.payload.user;
          state.needsVerification = false;
          state.verificationMessage = null;
          state.needsProfile = false;
          state.userProfile = null;
        }
        state.error = null;
        state.isInSignupProcess = false;
        console.log("Final state after signup:", {
          needsVerification: state.needsVerification,
          verificationMessage: state.verificationMessage,
          error: state.error,
        });
      })
      .addCase(signup.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Signup failed";
        state.needsVerification = false;
        state.verificationMessage = null;
        state.needsProfile = false;
        state.userProfile = null;
        state.isInSignupProcess = false;
      });

    // Google Sign In
    builder
      .addCase(googleSignIn.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.needsProfile = false;
        state.userProfile = null;
      })
      .addCase(googleSignIn.fulfilled, (state, action) => {
        state.loading = false;
        // Exit guest mode when OAuth completes/initiates
        state.isGuest = false;

        // If user is null, it means OAuth flow was initiated
        if (!action.payload.user) {
          // OAuth flow initiated, don't set authenticated state yet
          // The callback will handle the actual authentication
          state.user = null;
          state.isAuthenticated = false;
          state.needsProfile = false;
          state.userProfile = null;
          state.error = null;
          state.needsVerification = false;
          state.verificationMessage = null;
        } else {
          // Normal authentication completed
          state.user = action.payload.user;
          state.isAuthenticated = true;
          state.needsProfile = action.payload.needsProfile;
          state.userProfile = null; // Will be fetched separately if needed
          state.error = null;
          state.needsVerification = false;
          state.verificationMessage = null;
        }
      })
      .addCase(googleSignIn.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Google sign in failed";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Apple Sign In
    builder
      .addCase(appleSignIn.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.needsProfile = false;
        state.userProfile = null;
      })
      .addCase(appleSignIn.fulfilled, (state, action) => {
        state.loading = false;
        state.isGuest = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null; // Will be fetched separately if needed
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(appleSignIn.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Apple sign in failed";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Process OAuth Callback
    builder
      .addCase(processOAuthCallbackAction.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(processOAuthCallbackAction.fulfilled, (state, action) => {
        state.loading = false;
        state.isGuest = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null; // Will be fetched separately if needed
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(processOAuthCallbackAction.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to process OAuth callback";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Login
    builder
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.needsProfile = false;
        state.userProfile = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.isGuest = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null; // Will be fetched separately if needed
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
        state.isInSignupProcess = false;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Login failed";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Logout
    builder
      .addCase(logout.pending, (state) => {
        state.loading = true;
      })
      .addCase(logout.fulfilled, (state) => {
        console.log("🔐 Logout.fulfilled - switching to guest mode");
        applyGuestSession(state);
        // Keep storedCredentials for biometric login
      })
      .addCase(logout.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Logout failed";
      });

    // Get current session
    builder
      .addCase(getCurrentSession.pending, (state) => {
        state.loading = true;
      })
      .addCase(getCurrentSession.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          state.isGuest = false;
          state.user = action.payload.user;
          state.isAuthenticated = true;
          state.needsProfile = action.payload.needsProfile;
          state.userProfile = null; // Will be fetched separately if needed
        } else {
          state.user = null;
          state.userProfile = null;
          state.isAuthenticated = false;
          state.needsProfile = false;
        }
        state.error = null;
      })
      .addCase(getCurrentSession.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to get session";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Fetch user profile
    builder
      .addCase(fetchUserProfile.pending, (state) => {
        state.profileLoading = true;
        state.profileError = null;
      })
      .addCase(fetchUserProfile.fulfilled, (state, action) => {
        state.profileLoading = false;
        // Only overwrite userProfile when we got a valid profile; preserve existing on fetch failure
        if (action.payload) {
          state.userProfile = action.payload;
        }
        state.needsProfile = !state.userProfile;
        state.profileError = null;
        // Ensure user is authenticated and all states are properly set
        state.isGuest = false;
        state.isAuthenticated = !!state.user;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(fetchUserProfile.rejected, (state, action) => {
        state.profileLoading = false;
        state.profileError = action.payload || "Failed to fetch user profile";
        // Do not clear userProfile on transient failure; keep rehydrated/previous profile
        state.needsProfile = !state.userProfile;
        // Keep user authenticated
        state.isAuthenticated = !!state.user;
      });

    // Create user profile
    builder
      .addCase(createUserProfile.pending, (state) => {
        state.profileLoading = true;
        state.profileError = null;
      })
      .addCase(createUserProfile.fulfilled, (state, action) => {
        state.profileLoading = false;
        state.userProfile = action.payload;
        state.needsProfile = false;
        state.profileError = null;
        // Ensure user is authenticated and all states are properly set
        state.isGuest = false;
        state.isAuthenticated = !!state.user;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(createUserProfile.rejected, (state, action) => {
        state.profileLoading = false;
        state.profileError = action.payload || "Failed to create user profile";
        // Keep user authenticated but mark as needing profile
        state.needsProfile = true;
      });

    // Update user profile
    builder
      .addCase(updateUserProfile.pending, (state) => {
        state.profileLoading = true;
        state.profileError = null;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.profileLoading = false;
        state.userProfile = action.payload;
        state.profileError = null;
        // Ensure user is authenticated and all states are properly set
        state.isGuest = false;
        state.isAuthenticated = !!state.user;
        state.needsProfile = false;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(updateUserProfile.rejected, (state, action) => {
        state.profileLoading = false;
        state.profileError = action.payload || "Failed to update user profile";
      });

    // Delete user profile
    builder
      .addCase(deleteUserProfile.pending, (state) => {
        state.profileLoading = true;
        state.profileError = null;
      })
      .addCase(deleteUserProfile.fulfilled, (state) => {
        state.profileLoading = false;
        state.userProfile = null;
        state.needsProfile = true;
        state.profileError = null;
      })
      .addCase(deleteUserProfile.rejected, (state, action) => {
        state.profileLoading = false;
        state.profileError = action.payload || "Failed to delete user profile";
      });

    // Check user has profile
    builder
      .addCase(checkUserHasProfile.pending, (state) => {
        state.profileLoading = true;
        state.profileError = null;
      })
      .addCase(checkUserHasProfile.fulfilled, (state, action) => {
        state.profileLoading = false;
        state.needsProfile = !action.payload;
        state.profileError = null;
        // Ensure user is authenticated and all states are properly set
        state.isAuthenticated = !!state.user;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(checkUserHasProfile.rejected, (state, action) => {
        state.profileLoading = false;
        state.profileError = action.payload || "Failed to check user profile";
        state.needsProfile = true;
        // Keep user authenticated but mark as needing profile
        state.isAuthenticated = !!state.user;
      });

    // Save product
    builder
      .addCase(saveProduct.pending, (state) => {
        state.savedProductsLoading = true;
        state.savedProductsError = null;
      })
      .addCase(saveProduct.fulfilled, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductIds = action.payload.saved_product_ids;
        state.savedProductsError = null;
      })
      .addCase(saveProduct.rejected, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductsError = action.payload || "Failed to save product";
      });

    // Unsave product
    builder
      .addCase(unsaveProduct.pending, (state) => {
        state.savedProductsLoading = true;
        state.savedProductsError = null;
      })
      .addCase(unsaveProduct.fulfilled, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductIds = action.payload.saved_product_ids;
        state.savedProductsError = null;
      })
      .addCase(unsaveProduct.rejected, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductsError = action.payload || "Failed to unsave product";
      });

    // Fetch saved products
    builder
      .addCase(fetchSavedProducts.pending, (state) => {
        state.savedProductsLoading = true;
        state.savedProductsError = null;
      })
      .addCase(fetchSavedProducts.fulfilled, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductIds = action.payload;
        state.savedProductsError = null;
      })
      .addCase(fetchSavedProducts.rejected, (state, action) => {
        state.savedProductsLoading = false;
        state.savedProductsError =
          action.payload || "Failed to fetch saved products";
      });

    // Forgot password
    builder
      .addCase(forgotPassword.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(forgotPassword.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
        // Forgot password doesn't change user state, just clears any errors
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to send password reset email";
      });

    // Login with tokens
    builder
      .addCase(loginWithTokens.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.needsProfile = false;
        state.userProfile = null;
      })
      .addCase(loginWithTokens.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null; // Will be fetched separately if needed
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(loginWithTokens.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to login with tokens";
        state.needsProfile = false;
        state.userProfile = null;
      });

    // Update password
    builder
      .addCase(updatePassword.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updatePassword.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        // Password update doesn't change user state, just clears any errors
      })
      .addCase(updatePassword.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to update password";
      })
      // Biometric Authentication Cases
      .addCase(setupBiometricAuthAction.pending, (state) => {
        state.biometricLoading = true;
        state.biometricError = null;
      })
      .addCase(setupBiometricAuthAction.fulfilled, (state) => {
        state.biometricLoading = false;
        state.biometricEnabled = true;
        state.biometricError = null;
      })
      .addCase(setupBiometricAuthAction.rejected, (state, action) => {
        state.biometricLoading = false;
        state.biometricError =
          action.payload || "Failed to setup biometric authentication";
      })
      .addCase(biometricLoginAction.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(biometricLoginAction.fulfilled, (state, action) => {
        state.loading = false;
        state.isGuest = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null;
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
      })
      .addCase(biometricLoginAction.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Biometric authentication failed";
      })
      .addCase(disableBiometricAuthAction.pending, (state) => {
        state.biometricLoading = true;
        state.biometricError = null;
      })
      .addCase(disableBiometricAuthAction.fulfilled, (state) => {
        state.biometricLoading = false;
        state.biometricEnabled = false;
        state.biometricError = null;
      })
      .addCase(disableBiometricAuthAction.rejected, (state, action) => {
        state.biometricLoading = false;
        state.biometricError =
          action.payload || "Failed to disable biometric authentication";
      })
      .addCase(checkBiometricStatusAction.pending, (state) => {
        state.biometricLoading = true;
        state.biometricError = null;
      })
      .addCase(checkBiometricStatusAction.fulfilled, (state, action) => {
        state.biometricLoading = false;
        state.biometricEnabled = action.payload;
        state.biometricError = null;
      })
      .addCase(checkBiometricStatusAction.rejected, (state, action) => {
        state.biometricLoading = false;
        state.biometricError =
          action.payload || "Failed to check biometric status";
      });

    // Phone Authentication Cases
    builder
      .addCase(sendPhoneOTP.pending, (state) => {
        state.otpLoading = true;
        state.otpError = null;
      })
      .addCase(sendPhoneOTP.fulfilled, (state) => {
        state.otpLoading = false;
        state.otpSent = true;
        state.otpError = null;
      })
      .addCase(sendPhoneOTP.rejected, (state, action) => {
        state.otpLoading = false;
        state.otpError = action.payload || "Failed to send OTP";
      })
      .addCase(verifyPhoneOTP.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.otpError = null;
      })
      .addCase(verifyPhoneOTP.fulfilled, (state, action) => {
        state.loading = false;
        state.isGuest = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.needsProfile = action.payload.needsProfile;
        state.userProfile = null; // Will be fetched separately if needed
        state.error = null;
        state.needsVerification = false;
        state.verificationMessage = null;
        state.isInSignupProcess = action.payload.isNewUser;
        // Store phone number from successful verification
        state.phoneNumber = action.payload.phone;
        state.otpSent = false;
        state.otpLoading = false;
        state.otpError = null;
        state.deletedAccountOffer = action.payload.deletedAccountOffer ?? null;
      })
      .addCase(verifyPhoneOTP.rejected, (state, action) => {
        state.loading = false;
        state.otpError = action.payload || "Failed to verify OTP";
      })
      .addCase(signupWithPhone.pending, (state) => {
        state.otpLoading = true;
        state.otpError = null;
      })
      .addCase(signupWithPhone.fulfilled, (state) => {
        state.otpLoading = false;
        state.otpSent = true;
        state.otpError = null;
        state.isInSignupProcess = true;
      })
      .addCase(signupWithPhone.rejected, (state, action) => {
        state.otpLoading = false;
        state.otpError = action.payload || "Failed to signup with phone";
      })
      .addCase(restoreDeletedCustomerAccount.fulfilled, (state) => {
        state.deletedAccountOffer = null;
        state.needsProfile = false;
      })
      .addCase(startFreshCustomerProfile.fulfilled, (state) => {
        state.deletedAccountOffer = null;
        state.needsProfile = true;
        state.isInSignupProcess = true;
        state.userProfile = null;
      });
  },
});

export const {
  setUser,
  setUserProfile,
  setLoading,
  setProfileLoading,
  setError,
  setProfileError,
  clearError,
  clearProfileError,
  clearVerification,
  setNeedsProfile,
  syncUserState,
  clearUserData,
  clearUserDataKeepCredentials,
  clearStoredCredentials,
  storeCredentials,
  setSignupProcess,
  enterGuestMode,
  exitGuestMode,
  setPhoneNumber,
  setOtpSent,
  clearOtpError,
  resetPhoneAuth,
} = authSlice.actions;
export default authSlice.reducer;
