// UAE Configuration
// This file contains UAE-specific settings for location services

export const UAE_CONFIG = {
  // UAE center coordinates (Dubai)
  CENTER: {
    latitude: 25.2048,
    longitude: 55.2708,
  },

  // UAE bounding box coordinates
  BOUNDS: {
    north: 26.0667, // Northernmost point
    south: 22.6333, // Southernmost point
    east: 56.3833, // Easternmost point
    west: 51.5833, // Westernmost point
  },

  // Search radius in meters (covers entire UAE)
  SEARCH_RADIUS: 500000, // 500km

  // Country code for Google Places API
  COUNTRY_CODE: "ae",

  // Default map region for UAE
  DEFAULT_MAP_REGION: {
    latitude: 25.2048,
    longitude: 55.2708,
    latitudeDelta: 5.0, // Shows most of UAE
    longitudeDelta: 5.0,
  },

  // Major UAE cities for quick selection
  MAJOR_CITIES: [
    { name: "Dubai", coordinates: { lat: 25.2048, lng: 55.2708 } },
    { name: "Abu Dhabi", coordinates: { lat: 24.4539, lng: 54.3773 } },
    { name: "Sharjah", coordinates: { lat: 25.3463, lng: 55.4209 } },
    { name: "Ajman", coordinates: { lat: 25.4052, lng: 55.5136 } },
    { name: "Umm Al Quwain", coordinates: { lat: 25.5654, lng: 55.5553 } },
    { name: "Ras Al Khaimah", coordinates: { lat: 25.6741, lng: 55.9804 } },
    { name: "Fujairah", coordinates: { lat: 25.1288, lng: 56.3265 } },
  ],

  // UAE-specific address components
  ADDRESS_COMPONENTS: {
    country: "United Arab Emirates",
    country_short: "UAE",
    currency: "AED",
    timezone: "Asia/Dubai",
  },
};

// Helper function to check if coordinates are within UAE
export const isWithinUAE = (lat: number, lng: number): boolean => {
  return (
    lat >= UAE_CONFIG.BOUNDS.south &&
    lat <= UAE_CONFIG.BOUNDS.north &&
    lng >= UAE_CONFIG.BOUNDS.west &&
    lng <= UAE_CONFIG.BOUNDS.east
  );
};

// Helper function to get UAE center coordinates as string
export const getUAECenterString = (): string => {
  return `${UAE_CONFIG.CENTER.latitude},${UAE_CONFIG.CENTER.longitude}`;
};
