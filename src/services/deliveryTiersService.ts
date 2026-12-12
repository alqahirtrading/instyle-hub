import supabase from "../../constants/supabase";

export interface DeliveryTier {
  id: number;
  center_point_id: number;
  radius_km: number;
  price: number;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface DeliveryTiersService {
  getDeliveryTiers: (centerPointId: number) => Promise<DeliveryTier[]>;
  getDeliveryTiersForCurrentCenterPoint: () => Promise<DeliveryTier[]>;
}

class DeliveryTiersServiceImpl implements DeliveryTiersService {
  private cachedTiers: Map<number, DeliveryTier[]> = new Map();
  private cacheExpiry: Map<number, number> = new Map();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  async getDeliveryTiers(centerPointId: number): Promise<DeliveryTier[]> {
    try {
      // Check if we have valid cached tiers for this center point
      const cached = this.cachedTiers.get(centerPointId);
      const expiry = this.cacheExpiry.get(centerPointId);

      if (cached && expiry && Date.now() < expiry) {
        console.log(
          `📍 Using cached delivery tiers for center point ${centerPointId}`
        );
        return cached;
      }

      console.log(
        `📍 Fetching delivery tiers from Supabase for center point ${centerPointId}...`
      );

      const { data, error } = await supabase
        .from("delivery_price_tiers")
        .select("*")
        .eq("center_point_id", centerPointId)
        .order("order_index", { ascending: true });

      if (error) {
        console.error(
          "[DeliveryTiersService] Failed to fetch delivery tiers:",
          error
        );
        throw error;
      }

      const tiers = data || [];

      // Cache the result
      this.cachedTiers.set(centerPointId, tiers);
      this.cacheExpiry.set(centerPointId, Date.now() + this.CACHE_DURATION);

      console.log(
        `📍 Delivery tiers fetched successfully: ${tiers.length} tiers found`
      );

      return tiers;
    } catch (error) {
      console.error(
        "[DeliveryTiersService] Error fetching delivery tiers:",
        error
      );
      return [];
    }
  }

  async getDeliveryTiersForCurrentCenterPoint(): Promise<DeliveryTier[]> {
    try {
      // First, get the current center point
      const { centerPointService } = await import("./centerPointService");
      const centerPoint = await centerPointService.getCenterPoint();

      if (!centerPoint) {
        console.log("📍 No center point found, cannot fetch delivery tiers");
        return [];
      }

      return await this.getDeliveryTiers(centerPoint.id);
    } catch (error) {
      console.error(
        "[DeliveryTiersService] Error fetching tiers for current center point:",
        error
      );
      return [];
    }
  }

  // Clear cache for a specific center point (useful for testing or when you want to force refresh)
  clearCache(centerPointId?: number): void {
    if (centerPointId) {
      this.cachedTiers.delete(centerPointId);
      this.cacheExpiry.delete(centerPointId);
    } else {
      this.cachedTiers.clear();
      this.cacheExpiry.clear();
    }
  }
}

// Export singleton instance
export const deliveryTiersService = new DeliveryTiersServiceImpl();
