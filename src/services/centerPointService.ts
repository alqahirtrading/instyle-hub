import supabase from "../../constants/supabase";
import {
  setCenterPoint,
  setCenterPointError,
  setCenterPointLoading,
  updateCenterPoint,
} from "../slices/centerPointSlice";
import { store } from "../store/store";

export interface CenterPoint {
  id: number;
  address: string;
  latitude: number;
  longitude: number;
  created_at: string;
  updated_at: string;
}

export interface CenterPointService {
  getCenterPoint: () => Promise<CenterPoint | null>;
  updateCenterPoint: (
    latitude: number,
    longitude: number,
    address: string
  ) => Promise<CenterPoint | null>;
}

class CenterPointServiceImpl implements CenterPointService {
  private cachedCenterPoint: CenterPoint | null = null;
  private cacheExpiry: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  async getCenterPoint(): Promise<CenterPoint | null> {
    try {
      // Check Redux store first
      const state = store.getState();
      const reduxCenterPoint = state.centerPoint.centerPoint;
      const lastFetched = state.centerPoint.lastFetched;

      // If we have a recent center point in Redux (less than 5 minutes old), use it
      if (
        reduxCenterPoint &&
        lastFetched &&
        Date.now() - lastFetched < this.CACHE_DURATION
      ) {
        console.log("📍 Using center point from Redux store");
        return reduxCenterPoint;
      }

      // Check if we have a valid cached center point
      if (this.cachedCenterPoint && Date.now() < this.cacheExpiry) {
        console.log("📍 Using cached center point");
        // Update Redux store with cached data
        store.dispatch(setCenterPoint(this.cachedCenterPoint));
        return this.cachedCenterPoint;
      }

      console.log("📍 Fetching center point from Supabase...");
      store.dispatch(setCenterPointLoading(true));

      const { data, error } = await supabase
        .from("center_point")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 is "no rows returned"
        console.error(
          "[CenterPointService] Failed to fetch center point:",
          error
        );
        store.dispatch(setCenterPointError(error.message));
        throw error;
      }

      if (!data) {
        console.log("📍 No center point found in database");
        store.dispatch(
          setCenterPointError("No center point found in database")
        );
        return null;
      }

      // Cache the result
      this.cachedCenterPoint = data;
      this.cacheExpiry = Date.now() + this.CACHE_DURATION;

      // Update Redux store
      store.dispatch(setCenterPoint(data));

      console.log("📍 Center point fetched successfully:", {
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
      });

      return data;
    } catch (error) {
      console.error("[CenterPointService] Error fetching center point:", error);
      store.dispatch(
        setCenterPointError(
          error instanceof Error ? error.message : "Unknown error"
        )
      );
      return null;
    }
  }

  async updateCenterPoint(
    latitude: number,
    longitude: number,
    address: string
  ): Promise<CenterPoint | null> {
    try {
      console.log("📍 Updating center point...", {
        latitude,
        longitude,
        address,
      });

      const { data, error } = await supabase
        .from("center_point")
        .upsert({
          latitude,
          longitude,
          address,
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error("Error updating center point:", error);
        return null;
      }

      // Clear cache to force refresh
      this.cachedCenterPoint = null;
      this.cacheExpiry = 0;

      // Update Redux store
      store.dispatch(updateCenterPoint(data));

      console.log("📍 Center point updated successfully:", data);
      return data;
    } catch (error) {
      console.error("Error in updateCenterPoint:", error);
      return null;
    }
  }

  // Clear cache (useful for testing or when you want to force refresh)
  clearCache(): void {
    this.cachedCenterPoint = null;
    this.cacheExpiry = 0;
  }
}

// Export singleton instance
export const centerPointService = new CenterPointServiceImpl();

// Export default center point as fallback
export const DEFAULT_CENTER_POINT = {
  latitude: 19.076,
  longitude: 72.8777,
  address: "Default center location",
};
