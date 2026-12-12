import RemoteImage from "./RemoteImage";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { heightToDp, widthToDp } from "../constants/Responsive";
import {
  fetchActiveUrgentDeliveryPlans,
  getCachedActiveUrgentDeliveryPlans,
  UrgentDelivery,
} from "../hooks/useUrgentDelivery";
import {
  extractPincodeFromText,
  googlePlacesService,
} from "../src/services/googlePlaces";
import { setUserLocation } from "../src/slices/userLocationSlice";
import { goBackWithinApp } from "../src/utils/goBackWithinApp";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { HomepageSection } from "../src/types/homepageSections";
import { isWithinIndiaDailyWindow } from "../src/utils/indiaActiveHours.mjs";

/** Extra taps in one burst must not stack the urgent screen. */
let urgentOpenLockUntil = 0;
type HomeQuickDealBadgesProps = {
  refreshKey?: number;
  /** Use replace when already on an urgent listing so plans don't stack. */
  replaceOnNavigate?: boolean;
  /** Hide the plan the user is already viewing. */
  excludePlanId?: string | null;
};

function normalizePincode(value: string | number | null | undefined): string {
  return String(value ?? "").trim();
}

function urgentSectionToPlan(section: HomepageSection): UrgentDelivery {
  return {
    id: section.urgent_delivery_id || section.id,
    title: section.title,
    start_time: section.start_time,
    end_time: section.end_time,
    is_active: section.is_active,
    image: section.image,
    active_start_time: (section as { active_start_time?: string | null })
      .active_start_time,
    active_end_time: (section as { active_end_time?: string | null })
      .active_end_time,
    price: 0,
    pincodes: [],
    created_at: section.created_at,
    updated_at: section.updated_at,
  };
}

function HomeQuickDealBadges({
  refreshKey = 0,
  replaceOnNavigate = false,
  excludePlanId = null,
}: HomeQuickDealBadgesProps) {
  const dispatch = useAppDispatch();
  const userLocation = useAppSelector((state) => state.userLocation);
  const homepageSections = useAppSelector(
    (state) => state.homepageSections?.sections,
  );
  const homepageUrgent = React.useMemo(
    () =>
      (homepageSections ?? []).filter(
        (section) => section.section_type === "urgent",
      ),
    [homepageSections],
  );
  const [plans, setPlans] = useState<UrgentDelivery[]>(() =>
    getCachedActiveUrgentDeliveryPlans(),
  );
  const resolveAttemptKey = useRef<string | null>(null);

  // Backfill pincode for saved locations that never stored one
  useEffect(() => {
    const stored = normalizePincode(userLocation.pincode);
    if (stored) return;
    if (!userLocation.latitude || !userLocation.longitude) return;

    const attemptKey = `${userLocation.latitude},${userLocation.longitude}`;
    if (resolveAttemptKey.current === attemptKey) return;
    resolveAttemptKey.current = attemptKey;

    let cancelled = false;

    googlePlacesService
      .reverseGeocode(userLocation.latitude, userLocation.longitude)
      .then((result) => {
        if (cancelled) return;
        const resolved =
          result?.pincode?.trim() ||
          extractPincodeFromText(result?.address) ||
          extractPincodeFromText(userLocation.address) ||
          extractPincodeFromText(userLocation.label) ||
          null;
        if (!resolved) return;
        dispatch(
          setUserLocation({
            latitude: userLocation.latitude,
            longitude: userLocation.longitude,
            address: userLocation.address,
            label: userLocation.label,
            pincode: resolved,
          })
        );
      })
      .catch((error) => {
        console.warn("Failed to resolve location pincode:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [
    dispatch,
    userLocation.address,
    userLocation.label,
    userLocation.latitude,
    userLocation.longitude,
    userLocation.pincode,
  ]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const load = () => {
      fetchActiveUrgentDeliveryPlans({ force: refreshKey > 0 || attempt > 0 })
        .then((data) => {
          if (!cancelled) setPlans(data);
        })
        .catch((error) => {
          console.warn("Failed to load urgent delivery plans:", error);
          if (cancelled || attempt >= 2) return;
          attempt += 1;
          timer = setTimeout(load, 1200 * attempt);
        });
    };

    load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [refreshKey]);

  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const fallbackPlans = homepageUrgent.map(urgentSectionToPlan);
  const sourcePlans = (plans.length > 0 ? plans : fallbackPlans).filter((plan) =>
    isWithinIndiaDailyWindow(plan.active_start_time, plan.active_end_time, clock),
  );

  if (sourcePlans.length === 0) {
    return null;
  }

  // Always show active plan badges on home. Out-of-area is handled on the
  // urgent listing (SearchResults), not by hiding discovery on home.
  const visiblePlans = (excludePlanId
    ? sourcePlans.filter((plan) => plan.id !== excludePlanId)
    : sourcePlans
  )
    .slice()
    .sort(
      (a, b) =>
        Number(Boolean(b.is_home_screen)) - Number(Boolean(a.is_home_screen)),
    );

  if (visiblePlans.length === 0) {
    return null;
  }

  const handlePress = (plan: UrgentDelivery) => {
    const now = Date.now();
    if (now < urgentOpenLockUntil) return;
    urgentOpenLockUntil = now + 700;
    if (plan.is_home_screen) {
      if (replaceOnNavigate) {
        goBackWithinApp();
        return;
      }
      router.replace("/(tabs)");
      return;
    }
    const params = {
      homepageSectionId: plan.id,
      searchQuery: plan.title ?? "",
      urgentDelivery: "1",
    };
    // Already on the urgent listing. Replacing SearchResults with itself makes
    // UIKit push the same view controller twice and abort the app.
    if (replaceOnNavigate) {
      router.setParams(params);
      return;
    }
    // Open on the first touch. The listing screen shows a loader while products arrive.
    router.push({
      pathname: "/(tabs)/urgent",
      params,
    });
  };

  return (
    <ScrollView
      horizontal
      style={styles.scroll}
      contentContainerStyle={styles.row}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
    >
      {visiblePlans.map((plan) => {
        const caption =
          plan.delivery_time_label || plan.title || "Urgent delivery";
        return (
          <TouchableOpacity
            key={plan.id}
            style={styles.card}
            activeOpacity={0.4}
            delayPressIn={0}
            hitSlop={24}
            onPress={() => handlePress(plan)}
          >
            <View pointerEvents="none" style={styles.imageFrame}>
              {plan.image ? (
                <RemoteImage
                  uri={plan.image}
                  style={styles.image}
                  contentFit="contain"
                  recyclingKey={plan.id}
                  thumb={{ quality: 70 }}
                  pointerEvents="none"
                />
              ) : (
                <View style={[styles.image, styles.imageFallback]}>
                  <Text style={styles.fallbackText} numberOfLines={2}>
                    {caption}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export default React.memo(HomeQuickDealBadges);

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    zIndex: 5,
    elevation: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingLeft: widthToDp(5),
    paddingRight: widthToDp(8),
    paddingTop: heightToDp(2.2),
    marginTop: heightToDp(1.2),
    marginBottom: heightToDp(1.4),
    gap: widthToDp(3),
  },
  card: {
    width: widthToDp(34),
    height: widthToDp(34),
    alignItems: "center",
    justifyContent: "center",
    zIndex: 6,
    elevation: 8,
  },
  imageFrame: {
    width: widthToDp(32),
    height: widthToDp(32),
    borderRadius: widthToDp(4),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  image: {
    width: widthToDp(30),
    height: widthToDp(30),
    borderRadius: widthToDp(4),
    backgroundColor: "#FDFBF7",
  },
  imageFallback: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    backgroundColor: Colors.light.primary,
  },
  fallbackText: {
    color: Colors.light.buttonText,
    fontSize: widthToDp(2.4),
    fontWeight: "700",
    textAlign: "center",
  },
});
