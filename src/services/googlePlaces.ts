// Google Places API Service
// This service handles location search and geocoding using Google Places API (Worldwide)

import { GOOGLE_MAPS_API_KEY } from "@/constants/ApiUtills";

export interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

export interface PlaceDetails {
  place_id: string;
  formatted_address: string;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  address_components: Array<{
    long_name: string;
    short_name: string;
    types: string[];
  }>;
  name: string;
}

export interface AddressComponent {
  street_number?: string;
  route?: string;
  sublocality?: string;
  locality?: string;
  administrative_area_level_1?: string;
  country?: string;
  postal_code?: string;
}

/** Leading segment Google often prepends to formatted_address (Open Location Code / Plus Code). */
const PLUS_CODE_PREFIX_REGEX = /^[A-Z0-9]+\+[A-Z0-9]+,?\s*/i;

/** Prefer 6-digit Indian PIN; also accept common 4–8 digit postal codes. */
const PINCODE_IN_TEXT_REGEX = /\b(\d{6})\b|\b(\d{4,8})\b/;

export function stripPlusCodePrefix(formatted: string): string {
  if (!formatted?.trim()) return formatted ?? "";
  const stripped = formatted.replace(PLUS_CODE_PREFIX_REGEX, "").trim();
  return stripped.length > 0 ? stripped : formatted.trim();
}

export function extractPincodeFromText(text?: string | null): string | undefined {
  if (!text) return undefined;
  const match = String(text).match(PINCODE_IN_TEXT_REGEX);
  return match?.[1] || match?.[2] || undefined;
}

class GooglePlacesService {
  private apiKey: string;

  constructor() {
    this.apiKey = GOOGLE_MAPS_API_KEY;
    if (!this.apiKey) {
      console.warn(
        "Google Places API key not found. Please set EXPO_PUBLIC_GOOGLE_PLACES_API_KEY"
      );
    }
  }

  // Search for places based on input text (Worldwide)
  async searchPlaces(input: string): Promise<PlacePrediction[]> {
    if (!this.apiKey) {
      throw new Error("Google Places API key not configured");
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
          input
        )}&key=${this.apiKey}&language=en`
      );

      const data = await response.json();

      if (data.status !== "OK") {
        throw new Error(`Google Places API error: ${data.status}`);
      }

      return data.predictions || [];
    } catch (error) {
      console.error("Error searching places:", error);
      throw error;
    }
  }

  // Get detailed information about a specific place
  async getPlaceDetails(placeId: string): Promise<PlaceDetails> {
    if (!this.apiKey) {
      throw new Error("Google Places API key not configured");
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=place_id,formatted_address,geometry,address_components,name&key=${this.apiKey}&language=en`
      );

      const data = await response.json();

      if (data.status !== "OK") {
        throw new Error(`Google Places API error: ${data.status}`);
      }

      return data.result;
    } catch (error) {
      console.error("Error getting place details:", error);
      throw error;
    }
  }

  // Parse address components from Google Places response
  parseAddressComponents(addressComponents: any[]): AddressComponent {
    const components: AddressComponent = {};

    for (const component of addressComponents) {
      const types = component.types;

      if (types.includes("street_number")) {
        components.street_number = component.long_name;
      } else if (types.includes("route")) {
        components.route = component.long_name;
      } else if (types.includes("sublocality")) {
        components.sublocality = component.long_name;
      } else if (types.includes("locality")) {
        components.locality = component.long_name;
      } else if (types.includes("administrative_area_level_1")) {
        components.administrative_area_level_1 = component.long_name;
      } else if (types.includes("country")) {
        components.country = component.long_name;
      } else if (types.includes("postal_code")) {
        components.postal_code = component.long_name;
      }
    }

    return components;
  }

  // Build address string from components
  buildAddressString(components: AddressComponent): string {
    const parts: string[] = [];

    if (components.street_number && components.route) {
      parts.push(`${components.street_number} ${components.route}`);
    } else if (components.route) {
      parts.push(components.route);
    }

    if (components.sublocality) {
      parts.push(components.sublocality);
    }

    if (components.locality) {
      parts.push(components.locality);
    }

    if (components.administrative_area_level_1) {
      parts.push(components.administrative_area_level_1);
    }

    if (components.postal_code) {
      parts.push(components.postal_code);
    }

    if (components.country) {
      parts.push(components.country);
    }

    return parts.join(", ");
  }

  // Reverse geocode coordinates to a readable address
  async reverseGeocode(
    lat: number,
    lng: number
  ): Promise<{ address: string; label: string; pincode?: string } | null> {
    if (!this.apiKey) {
      throw new Error("Google Places API key not configured");
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${this.apiKey}&language=en`
      );
      const data = await response.json();

      if (data.status !== "OK" || !data.results || data.results.length === 0) {
        return null;
      }

      const result = data.results[0];
      const components = this.parseAddressComponents(
        result.address_components || []
      );

      // Neighborhood results often omit postal_code — scan all geocode results
      let pincode = components.postal_code;
      if (!pincode) {
        for (const entry of data.results) {
          const parsed = this.parseAddressComponents(
            entry.address_components || []
          );
          if (parsed.postal_code) {
            pincode = parsed.postal_code;
            break;
          }
          const fromText = extractPincodeFromText(entry.formatted_address);
          if (fromText) {
            pincode = fromText;
            break;
          }
        }
      }
      if (!pincode) {
        pincode = extractPincodeFromText(result.formatted_address);
      }

      const address = stripPlusCodePrefix(result.formatted_address || "");
      const city =
        components.locality ||
        components.sublocality ||
        components.administrative_area_level_1;
      const country =
        components.country === "United Arab Emirates"
          ? "U.A.E."
          : components.country;
      const label = [city, country].filter(Boolean).join(", ") || address;

      return {
        address,
        label,
        pincode: pincode || undefined,
      };
    } catch (error) {
      console.error("Error reverse geocoding:", error);
      return null;
    }
  }

  // Get coordinates from address (reverse geocoding - Worldwide)
  async getCoordinatesFromAddress(
    address: string
  ): Promise<{ lat: number; lng: number } | null> {
    if (!this.apiKey) {
      throw new Error("Google Places API key not configured");
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          address
        )}&key=${this.apiKey}`
      );

      const data = await response.json();

      if (data.status !== "OK" || !data.results || data.results.length === 0) {
        return null;
      }

      const location = data.results[0].geometry.location;
      return {
        lat: location.lat,
        lng: location.lng,
      };
    } catch (error) {
      console.error("Error getting coordinates from address:", error);
      return null;
    }
  }
}

export const googlePlacesService = new GooglePlacesService();
