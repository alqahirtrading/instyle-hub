import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface UserLocation {
  latitude: number;
  longitude: number;
  address: string;
  label: string;
  pincode?: string | null;
}

/** Shown on open, before the device location prompt resolves. */
export const SRINAGAR_DEFAULT_LOCATION: UserLocation = {
  latitude: 34.0837,
  longitude: 74.7973,
  address: "Srinagar, Jammu and Kashmir",
  label: "Srinagar",
  pincode: "190001",
};

const DUBAI_DEFAULT_LAT = 25.2048;
const DUBAI_DEFAULT_LNG = 55.2708;

/** Saved copies of the old Dubai placeholder, not a place the user chose. */
export function isLegacyDubaiDefault(
  location: Partial<UserLocation> | null | undefined,
): boolean {
  if (!location) return false;
  const label = (location.label || "").trim();
  const address = (location.address || "").trim();
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  return (
    label === "Dubai, U.A.E." ||
    address === "Dubai, United Arab Emirates" ||
    (Math.abs(latitude - DUBAI_DEFAULT_LAT) < 0.0001 &&
      Math.abs(longitude - DUBAI_DEFAULT_LNG) < 0.0001)
  );
}

const COORDINATE_TEXT = /^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/;

/** Header text. Never show a raw latitude, longitude pair. */
export function displayLocationText(
  location: Partial<UserLocation> | null | undefined,
): string {
  const candidates = [location?.label, location?.address];
  for (const value of candidates) {
    const text = (value || "").trim();
    if (text && !COORDINATE_TEXT.test(text)) return text;
  }
  return SRINAGAR_DEFAULT_LOCATION.label;
}

const initialState: UserLocation = SRINAGAR_DEFAULT_LOCATION;

const userLocationSlice = createSlice({
  name: "userLocation",
  initialState,
  reducers: {
    setUserLocation: (_state, action: PayloadAction<UserLocation>) => {
      return action.payload;
    },
  },
});

export const { setUserLocation } = userLocationSlice.actions;
export default userLocationSlice.reducer;
