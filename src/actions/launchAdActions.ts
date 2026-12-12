import { Image } from "expo-image";
import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { LaunchAd } from "../types/launchAds";

const FETCH_TIMEOUT_MS = 2500;
const IMAGE_PREFETCH_TIMEOUT_MS = 5000;

const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Launch ad fetch timed out")), ms)
    ),
  ]);

export async function fetchActiveLaunchAdFromApi(): Promise<LaunchAd | null> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("launch_ads")
    .select("*")
    .eq("is_active", true)
    .lte("start_time", now)
    .gte("end_time", now)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ?? null;
}

export async function prefetchLaunchAdImage(uri: string): Promise<boolean> {
  try {
    const result = await withTimeout(
      Image.prefetch(uri),
      IMAGE_PREFETCH_TIMEOUT_MS
    );
    return Boolean(result);
  } catch (error) {
    console.warn("Launch ad image prefetch failed:", error);
    return false;
  }
}

export async function fetchActiveLaunchAdWithTimeout(): Promise<LaunchAd | null> {
  try {
    const ad = await withTimeout(fetchActiveLaunchAdFromApi(), FETCH_TIMEOUT_MS);
    if (!ad?.image) {
      return null;
    }
    const loaded = await prefetchLaunchAdImage(ad.image);
    return loaded ? ad : null;
  } catch (error) {
    console.warn("Launch ad fetch failed or timed out:", error);
    return null;
  }
}

export const fetchActiveLaunchAd = createAsyncThunk<
  LaunchAd | null,
  void,
  { rejectValue: string }
>("launchAds/fetchActiveLaunchAd", async (_, { rejectWithValue }) => {
  try {
    return await fetchActiveLaunchAdFromApi();
  } catch (error) {
    console.error("Error fetching launch ad:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch launch ad"
    );
  }
});
