// Shared auth types to avoid circular dependencies

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone: string;
  address: string;
  is_client: boolean;
  user_type: "customer" | "merchant";
  status?: string | null;
  deleted_at?: string | null;
  deletion_grace_ends_at?: string | null;
  prior_archive_id?: string | null;
  created_at: string;
  updated_at: string;
  profile_image?: string | null;
  // Additional fields for enhanced registration
  city?: string | null;
  country?: string | null;
  // Customer specific fields
  date_of_birth?: string | null;
  gender?: string | null;
  // Merchant specific fields
  store_name?: string;
  business_type?: "individual" | "company";
  trade_license?: string | null;
  vat_number?: string | null;
  bank_account_details?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  bank_name?: string | null;
  bank_address?: string | null;
  bank_ifsc_code?: string | null;
  business_latitude?: number | null;
  business_longitude?: number | null;
}

export interface SignupCredentials {
  email: string;
  password: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: any | null;
  userProfile: UserProfile | null;
  loading: boolean;
  error: string | null;
  needsVerification: boolean;
  needsProfile: boolean;
  isInSignupProcess: boolean | null;
}

// Credential storage functions
export const storeCredentials = (email: string, password: string) => {
  // Implementation moved to authSlice
};

export const clearStoredCredentials = () => {
  // Implementation moved to authSlice
};

export const clearUserDataKeepCredentials = () => {
  // Implementation moved to authSlice
};
