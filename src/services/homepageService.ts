import { SupabaseKey, SUPABASE_EDGE_FUNCTIONS } from "../../constants/ApiUtills";

const HOMEPAGE_PAGINATED_TIMEOUT_MS = 15000;
import { HomepageSection } from "../types/homepageSections";

export interface HomepageResponseDto {
  sections: any[];
}

export interface HomepagePaginatedResponseDto {
  sections: any[];
  page: number;
  pageSize: number;
  totalSections: number;
  hasMore: boolean;
}

export interface HomepageServiceResult {
  sections: HomepageSection[];
}

export type HomepageServiceErrorType =
  | "network"
  | "api_error"
  | "timeout"
  | "unknown";

export interface HomepageServiceError {
  type: HomepageServiceErrorType;
  message: string;
  status?: number;
}

const HOMEPAGE_TIMEOUT_MS = 15000;

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return await Promise.race<T>([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Request timed out")), ms),
    ),
  ]);
}

/**
 * Call the /homepage Supabase Edge Function and return raw sections data.
 * This does not transform products; the Redux thunk will map them to Product types.
 */
export async function fetchHomepageFromEdge(
  pincode?: string | null,
): Promise<HomepageResponseDto> {
  const params = new URLSearchParams();
  const normalizedPin = String(pincode ?? "").replace(/\D/g, "").trim();
  if (normalizedPin) params.set("pincode", normalizedPin);
  const qs = params.toString();
  const url = qs
    ? `${SUPABASE_EDGE_FUNCTIONS.HOMEPAGE}?${qs}`
    : SUPABASE_EDGE_FUNCTIONS.HOMEPAGE;
  const apiKey = SupabaseKey as string;

  try {
    const response = await withTimeout(
      fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
        },
      }),
      HOMEPAGE_TIMEOUT_MS,
    );

    const text = await response.text();

    let json: any;
    try {
      json = text ? JSON.parse(text) : {};
    } catch (e) {
      throw {
        type: "api_error",
        message: `Invalid JSON from /homepage: ${text || response.statusText}`,
        status: response.status,
      } as HomepageServiceError;
    }

    if (!response.ok) {
      const error: HomepageServiceError = {
        type: "api_error",
        message: json?.error || `HTTP ${response.status}`,
        status: response.status,
      };
      throw error;
    }

    return {
      sections: Array.isArray(json.sections) ? json.sections : [],
    };
  } catch (error: any) {
    if (error && typeof error === "object" && "type" in error) {
      throw error;
    }

    const isTimeout =
      error instanceof Error && error.message.includes("timed out");

    const wrapped: HomepageServiceError = {
      type: isTimeout ? "timeout" : "network",
      message:
        error instanceof Error
          ? error.message
          : "Network error fetching /homepage",
    };
    throw wrapped;
  }
}

/**
 * Call the paginated homepage edge function.
 */
export async function fetchHomepageFromEdgePaginated(
  page: number,
  pageSize: number,
  maxProductsPerSection?: number,
  pincode?: string | null,
): Promise<HomepagePaginatedResponseDto> {
  const base = SUPABASE_EDGE_FUNCTIONS.HOMEPAGE_PAGINATED;
  const params = new URLSearchParams({
    section_page: String(page),
    section_page_size: String(pageSize),
  });
  if (maxProductsPerSection != null) {
    params.set("max_products_per_section", String(maxProductsPerSection));
  }
  const normalizedPin = String(pincode ?? "").replace(/\D/g, "").trim();
  if (normalizedPin) {
    params.set("pincode", normalizedPin);
  }
  const url = `${base}?${params.toString()}`;
  if (__DEV__) {
    console.log("[homepageService] GET", base, {
      section_page: page,
      section_page_size: pageSize,
      max_products_per_section: maxProductsPerSection ?? "default",
    });
  }
  const apiKey = SupabaseKey as string;

  const response = await withTimeout(
    fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
      },
    }),
    HOMEPAGE_PAGINATED_TIMEOUT_MS
  );

  const text = await response.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : {};
  } catch (e) {
    throw {
      type: "api_error",
      message: `Invalid JSON from paginated homepage: ${text || response.statusText}`,
      status: response.status,
    } as HomepageServiceError;
  }

  if (!response.ok) {
    throw {
      type: "api_error",
      message: json?.error || `HTTP ${response.status}`,
      status: response.status,
    } as HomepageServiceError;
  }

  return {
    sections: Array.isArray(json.sections) ? json.sections : [],
    page: typeof json.page === "number" ? json.page : page,
    pageSize: typeof json.pageSize === "number" ? json.pageSize : pageSize,
    totalSections: typeof json.totalSections === "number" ? json.totalSections : 0,
    hasMore: Boolean(json.hasMore),
  };
}

