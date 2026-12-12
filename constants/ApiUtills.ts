export const API_URL = "http://localhost:3000/api";
export const API_URL_AVATAR = "https://ui-avatars.com/api/?name=";

export const SupabaseUrl = "https://qtblgcipsbemiichpvjq.supabase.co";
export const SupabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF0YmxnY2lwc2JlbWlpY2hwdmpxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3MjgzODIsImV4cCI6MjEwMzMwNDM4Mn0.t6ks1HNltqdSDkalnU2mrMFK3rhlvXIUng396XrZb5c";

export const PASSWORD_SECRET = "Gabber";
export const GOOGLE_MAPS_API_KEY = "AIzaSyC63tG08bXbqeWXWcMROK86zzfrxHaPc3Q";

// OLD_SUPABASE_URL="https://zcfdficqeguqkkqvhxps.supabase.co" \
// OLD_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjZmRmaWNxZWd1cWtrcXZoeHBzIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NDg5MDUyNCwiZXhwIjoyMDcwNDY2NTI0fQ.I9ju4HmlXWJX-OuksJtK2skprsQccgVhJDXrNnUxAZg" \
// NEW_SUPABASE_URL="https://qtblgcipsbemiichpvjq.supabase.co" \
// NEW_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF0YmxnY2lwc2JlbWlpY2hwdmpxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NzcyODM4MiwiZXhwIjoyMTAzMzA0MzgyfQ.n_JERlrquxF2b9xF1nxfbdwCMRHg9LuHwsGFI93ZCw4" \
// node scripts/migrate-supabase-storage.mjs

// Supabase Edge Functions URLs
export const SUPABASE_EDGE_FUNCTIONS = {
  SMART_WORKER: `${SupabaseUrl}/functions/v1/notifications`,
  RAZORPAY_HANDLER: `${SupabaseUrl}/functions/v1/razor-pay`,
  HOMEPAGE: `${SupabaseUrl}/functions/v1/homepage`,
  HOMEPAGE_PAGINATED: `${SupabaseUrl}/functions/v1/homepage-new`,
};

export const RAZORPAY_KEY_ID = "rzp_live_SQK03DbTNDKgL1";
export const RAZORPAY_KEY_SECRET = "QDcbeo1COFxRtETivjvLi46b";
