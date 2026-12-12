// Delivery Fee Calculator
// This utility calculates delivery fees based on distance from center point using tier-based pricing

import {
  centerPointService,
  DEFAULT_CENTER_POINT,
} from "@/src/services/centerPointService";
import { deliveryTiersService } from "@/src/services/deliveryTiersService";

export interface DeliveryLocation {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface DeliveryFeeResult {
  fee: number;
  isFreeShipping: boolean;
  distanceKm: number;
  zone: "local" | "nearby" | "distant" | "international";
  message?: string;
  requiresAdminApproval?: boolean;
}

// Get center coordinates from Redux store, database, or use default
async function getCenterCoordinates(): Promise<{
  latitude: number;
  longitude: number;
}> {
  try {
    // First try to get from Redux store
    const { store } = await import("../store/store");
    const state = store.getState();
    const reduxCenterPoint = state.centerPoint.centerPoint;

    if (reduxCenterPoint) {
      console.log("📍 Using center point from Redux store");
      return {
        latitude: reduxCenterPoint.latitude,
        longitude: reduxCenterPoint.longitude,
      };
    }

    // If not in Redux, fetch from database
    const centerPoint = await centerPointService.getCenterPoint();
    if (centerPoint) {
      return {
        latitude: centerPoint.latitude,
        longitude: centerPoint.longitude,
      };
    }
  } catch (error) {
    console.error("Error fetching center point, using default:", error);
  }

  // Fallback to default coordinates
  console.log("📍 Using default center point coordinates");
  return {
    latitude: DEFAULT_CENTER_POINT.latitude,
    longitude: DEFAULT_CENTER_POINT.longitude,
  };
}

// Distance calculation using Haversine formula
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Check if location is within India
function isWithinIndia(latitude: number, longitude: number): boolean {
  // India bounding box (approximate)
  const INDIA_BOUNDS = {
    north: 37.5,
    south: 6.0,
    east: 97.4,
    west: 68.0,
  };

  return (
    latitude >= INDIA_BOUNDS.south &&
    latitude <= INDIA_BOUNDS.north &&
    longitude >= INDIA_BOUNDS.west &&
    longitude <= INDIA_BOUNDS.east
  );
}

// Get delivery fee from tier based on distance
function getDeliveryFeeFromTiers(
  distanceKm: number,
  tiers: Array<{ radius_km: number; price: number }>
): {
  fee: number;
  tier: { radius_km: number; price: number } | null;
  exceedsAllTiers: boolean;
  maxRadius: number | null;
} {
  if (!tiers || tiers.length === 0) {
    return { fee: 0, tier: null, exceedsAllTiers: false, maxRadius: null };
  }

  // Find the maximum radius from all tiers
  const maxRadius = Math.max(...tiers.map((t) => t.radius_km));

  // Tiers are sorted by radius_km ascending (via order_index)
  // Find the first tier where distance <= radius_km
  for (const tier of tiers) {
    if (distanceKm <= tier.radius_km) {
      return { fee: tier.price, tier, exceedsAllTiers: false, maxRadius };
    }
  }

  // If distance exceeds all tiers, return flag indicating it's out of range
  return { fee: 0, tier: null, exceedsAllTiers: true, maxRadius };
}

// Calculate delivery fee based on distance using tier-based pricing
export async function calculateDeliveryFee(
  orderValue: number,
  deliveryLocation: DeliveryLocation
): Promise<DeliveryFeeResult> {
  // Get center coordinates (this function already checks Redux, then database, then defaults)
  // No need to call getCenterPoint() separately - getCenterCoordinates() handles it efficiently
  const centerCoordinates = await getCenterCoordinates();

  // Get center point for tier lookup (only if we need it for delivery tiers)
  // We'll fetch it only when needed to avoid redundant calls
  let centerPoint: { id: number } | null = null;

  const distanceKm = calculateDistance(
    centerCoordinates.latitude,
    centerCoordinates.longitude,
    deliveryLocation.latitude,
    deliveryLocation.longitude
  );

  // Check if location is within India
  const isInIndia = isWithinIndia(
    deliveryLocation.latitude,
    deliveryLocation.longitude
  );

  // Determine zone based on distance (for display purposes)
  let zone: "local" | "nearby" | "distant" | "international";
  if (!isInIndia) {
    zone = "international";
  } else if (distanceKm <= 50) {
    zone = "local";
  } else if (distanceKm <= 100) {
    zone = "nearby";
  } else {
    zone = "distant";
  }

  // Handle international shipping
  if (!isInIndia) {
    return {
      fee: 0,
      isFreeShipping: false,
      distanceKm: Math.round(distanceKm * 10) / 10,
      zone: "international",
      message: "International shipping - price will be confirmed by admin",
      requiresAdminApproval: true,
    };
  }

  // Fetch delivery tiers for the center point
  // Only fetch center point if we need it for tier lookup (after checking if location is in India)
  let tiers: Array<{ radius_km: number; price: number }> = [];
  if (isInIndia) {
    // Only fetch center point now that we know we need it for tier lookup
    const centerPointData = await centerPointService.getCenterPoint();
    if (centerPointData) {
      const deliveryTiers = await deliveryTiersService.getDeliveryTiers(
        centerPointData.id
      );
      tiers = deliveryTiers.map((tier) => ({
        radius_km: tier.radius_km,
        price: tier.price,
      }));
    }
  }

  // Get fee from tier matching
  const { fee, tier, exceedsAllTiers, maxRadius } = getDeliveryFeeFromTiers(
    distanceKm,
    tiers
  );

  console.log("🚚 [DELIVERY_FEE] Calculation result:", {
    distanceKm: distanceKm.toFixed(2),
    tiersCount: tiers.length,
    tiers: tiers.map((t) => `${t.radius_km}km: ₹${t.price}`),
    matchedTier: tier ? `${tier.radius_km}km: ₹${tier.price}` : null,
    fee,
    exceedsAllTiers,
    maxRadius,
  });

  // Handle case where distance exceeds all tiers
  if (exceedsAllTiers && maxRadius !== null) {
    return {
      fee: 0,
      isFreeShipping: false,
      distanceKm: Math.round(distanceKm * 10) / 10, // Round to 1 decimal place
      zone,
      message: `Delivery not available at the moment. Distance ${distanceKm.toFixed(
        1
      )}km exceeds maximum delivery radius of ${maxRadius}km.`,
      requiresAdminApproval: true, // Use this flag to indicate delivery is not available
    };
  }

  // Handle case where no tiers are configured
  if (tiers.length === 0) {
    return {
      fee: 0,
      isFreeShipping: false,
      distanceKm: Math.round(distanceKm * 10) / 10,
      zone,
      message: "Delivery pricing not configured. Please contact support.",
      requiresAdminApproval: true,
    };
  }

  // Determine if free shipping (fee is 0)
  const isFreeShipping = fee === 0;

  // Build message
  let message = "";
  if (isFreeShipping) {
    message = "Free shipping";
  } else if (tier) {
    message = `Delivery fee for ${distanceKm.toFixed(1)}km (within ${
      tier.radius_km
    }km zone)`;
  } else {
    message = `Delivery fee for ${distanceKm.toFixed(1)}km`;
  }

  return {
    fee,
    isFreeShipping,
    distanceKm: Math.round(distanceKm * 10) / 10, // Round to 1 decimal place
    zone,
    message,
    requiresAdminApproval: false,
  };
}

// Get delivery fee tiers for display
export function getDeliveryFeeTiers(
  zone: "local" | "nearby" | "distant" | "international"
) {
  switch (zone) {
    case "local":
      return [
        { minOrder: 0, maxOrder: 999, fee: 100, description: "Below ₹1000" },
        {
          minOrder: 1000,
          maxOrder: 1499,
          fee: 80,
          description: "₹1000 - ₹1499",
        },
        {
          minOrder: 1500,
          maxOrder: 1999,
          fee: 50,
          description: "₹1500 - ₹1999",
        },
        {
          minOrder: 2000,
          maxOrder: Infinity,
          fee: 0,
          description: "Above ₹2000 - Free",
        },
      ];

    case "nearby":
      return [
        { minOrder: 0, maxOrder: 999, fee: 150, description: "Below ₹1000" },
        {
          minOrder: 1000,
          maxOrder: 1499,
          fee: 150,
          description: "₹1000 - ₹1499",
        },
        {
          minOrder: 1500,
          maxOrder: 1999,
          fee: 130,
          description: "₹1500 - ₹1999",
        },
        {
          minOrder: 2000,
          maxOrder: 3499,
          fee: 100,
          description: "₹2000 - ₹3499",
        },
        {
          minOrder: 3500,
          maxOrder: Infinity,
          fee: 0,
          description: "Above ₹3500 - Free",
        },
      ];

    case "distant":
      return [
        {
          minOrder: 0,
          maxOrder: 4999,
          fee: 350,
          description: "Below ₹5000 (Min order required)",
        },
        {
          minOrder: 2000,
          maxOrder: 3999,
          fee: 180,
          description: "₹2000 - ₹3999",
        },
        {
          minOrder: 4000,
          maxOrder: Infinity,
          fee: 0,
          description: "Above ₹4000 - Free",
        },
      ];

    case "international":
      return [
        {
          minOrder: 0,
          maxOrder: Infinity,
          fee: 0,
          description: "Price to be confirmed by admin",
        },
      ];

    default:
      return [];
  }
}

// Format delivery fee result for display
export function formatDeliveryFeeResult(result: DeliveryFeeResult): string {
  if (result.requiresAdminApproval) {
    return "Price on request";
  }

  if (result.isFreeShipping) {
    return "Free shipping";
  }

  return `₹${result.fee}`;
}

// Get zone description
export function getZoneDescription(
  zone: "local" | "nearby" | "distant" | "international"
): string {
  switch (zone) {
    case "local":
      return "Within 50 KM";
    case "nearby":
      return "50-100 KM";
    case "distant":
      return "100-200 KM (India only)";
    case "international":
      return "Outside India";
    default:
      return "Unknown zone";
  }
}
