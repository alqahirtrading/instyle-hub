/**
 * Parse Supabase URLs by converting # to ? for React Navigation compatibility
 * Supabase uses # for query parameters, but React Navigation expects ?
 */
export const parseSupabaseUrl = (url: string): string => {
  let parsedUrl = url;
  if (url.includes("#")) {
    parsedUrl = url.replace("#", "?");
  }
  return parsedUrl;
};

/**
 * Extract tokens from Supabase redirect URL
 */
export const extractTokensFromUrl = (url: string) => {
  const parsedUrl = parseSupabaseUrl(url);
  const urlObj = new URL(parsedUrl);
  
  const access_token = urlObj.searchParams.get('access_token');
  const refresh_token = urlObj.searchParams.get('refresh_token');
  
  return {
    access_token,
    refresh_token,
  };
};
