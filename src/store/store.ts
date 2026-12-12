import AsyncStorage from "@react-native-async-storage/async-storage";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { createTransform, persistReducer, persistStore } from "redux-persist";
import { createMigrate } from "redux-persist";
import type { PersistConfig } from "redux-persist";
import authReducer from "../slices/authSlice";
import bannerReducer from "../slices/bannerSlice";
import launchAdReducer from "../slices/launchAdSlice";
import cartReducer from "../slices/cartSlice";
import categoriesReducer from "../slices/categoriesSlice";
import centerPointReducer from "../slices/centerPointSlice";
import driverReducer from "../slices/driverSlice";
import homepageSectionsReducer from "../slices/homepageSectionsSlice";
import notificationReducer from "../slices/notificationSlice";
import ordersReducer from "../slices/ordersSlice";
import productsReducer from "../slices/productsSlice";
import refundsReducer from "../slices/refundsSlice";
import promotedProductsReducer from "../slices/promotedProductsSlice";
import promotionSectionsReducer from "../slices/promotionSectionsSlice";
import searchHistoryReducer from "../slices/searchHistorySlice";
import userLocationReducer from "../slices/userLocationSlice";

// Transform to exclude isGuest from persistence
// Guest mode should not persist across app restarts
const authTransform = createTransform(
  // transform state on its way to being serialized and persisted
  (inboundState: any) => {
    if (inboundState && typeof inboundState === "object") {
      const { isGuest, ...rest } = inboundState;
      return rest;
    }
    return inboundState;
  },
  // transform state being rehydrated
  (outboundState: any) => {
    if (outboundState && typeof outboundState === "object") {
      // Never restore in-flight flags — a killed OTP/login left loading:true
      // and blocked the splash screen forever for authenticated users.
      return {
        ...outboundState,
        isGuest: false,
        loading: false,
        profileLoading: false,
        otpLoading: false,
        biometricLoading: false,
        savedProductsLoading: false,
      };
    }
    return outboundState;
  },
  // define which reducers this transform gets called for
  { whitelist: ["auth"] }
);

/** Do not persist search/filter UI lists — they caused SearchResults to show stale data after rehydrate. */
const productsPersistTransform = createTransform(
  (inboundState: any) => {
    if (!inboundState || typeof inboundState !== "object") return inboundState;
    const {
      searchResults: _sr,
      filteredResults: _fr,
      activeFilters: _af,
      searchQuery: _sq,
      loading: _l,
      error: _e,
      searchCurrentPage: _scp,
      searchHasMore: _shm,
      searchTotalCount: _stc,
      searchIsLoadingMore: _sim,
      filterCurrentPage: _fcp,
      filterHasMore: _fhm,
      filterTotalCount: _ftc,
      filterIsLoadingMore: _fim,
      ...persisted
    } = inboundState;
    return persisted;
  },
  (outboundState: any) => {
    if (!outboundState || typeof outboundState !== "object") {
      return outboundState;
    }
    return {
      ...outboundState,
      searchResults: [],
      filteredResults: [],
      activeFilters: null,
      searchQuery: null,
      loading: false,
      error: null,
      searchCurrentPage: 1,
      searchHasMore: true,
      searchTotalCount: 0,
      searchIsLoadingMore: false,
      filterCurrentPage: 1,
      filterHasMore: true,
      filterTotalCount: 0,
      filterIsLoadingMore: false,
    };
  },
  { whitelist: ["products"] }
);

const STALE_DATA_TTL_MS = 48 * 60 * 60 * 1000;
const MAX_PERSISTED_ORDERS = 50;

function isStale(lastFetched: unknown): boolean {
  return (
    typeof lastFetched === "number" &&
    lastFetched > 0 &&
    Date.now() - lastFetched > STALE_DATA_TTL_MS
  );
}

const productsCachePruneTransform = createTransform(
  (inboundState: any) => {
    if (!inboundState || typeof inboundState !== "object") return inboundState;
    if (!isStale(inboundState.lastFetched)) return inboundState;
    return {
      ...inboundState,
      products: [],
      currentPage: 1,
      hasMoreProducts: true,
      totalProducts: 0,
      isLoadingMore: false,
    };
  },
  (outboundState: any) => outboundState,
  { whitelist: ["products"] }
);

const homepageSectionsCachePruneTransform = createTransform(
  (inboundState: any) => {
    if (!inboundState || typeof inboundState !== "object") return inboundState;
    if (!isStale(inboundState.lastFetched)) return inboundState;
    return {
      ...inboundState,
      sections: [],
      loadingSections: {},
      hasMoreSections: false,
      currentPage: 0,
      isLoadingMoreSections: false,
    };
  },
  (outboundState: any) => outboundState,
  { whitelist: ["homepageSections"] }
);

const promotedProductsCachePruneTransform = createTransform(
  (inboundState: any) => {
    if (!inboundState || typeof inboundState !== "object") return inboundState;
    if (!isStale(inboundState.lastFetched)) return inboundState;
    return {
      ...inboundState,
      promotedProducts: [],
    };
  },
  (outboundState: any) => outboundState,
  { whitelist: ["promotedProducts"] }
);

const ordersCachePruneTransform = createTransform(
  (inboundState: any) => {
    if (!inboundState || typeof inboundState !== "object") return inboundState;
    const orders = Array.isArray(inboundState.orders) ? inboundState.orders : [];
    if (orders.length <= MAX_PERSISTED_ORDERS) return inboundState;
    return {
      ...inboundState,
      orders: orders.slice(0, MAX_PERSISTED_ORDERS),
      hasMore: true,
      currentPage: 1,
      loadingMore: false,
    };
  },
  (outboundState: any) => outboundState,
  { whitelist: ["orders"] }
);

// Nested persist config for auth reducer to exclude isGuest
const authPersistConfig = {
  key: "auth",
  storage: AsyncStorage,
  transforms: [authTransform],
};

const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authReducer),
  banners: bannerReducer,
  launchAds: launchAdReducer,
  categories: categoriesReducer,
  products: productsReducer,
  promotedProducts: promotedProductsReducer,
  cart: cartReducer,
  orders: ordersReducer,
  refunds: refundsReducer,
  drivers: driverReducer,
  notifications: notificationReducer,
  searchHistory: searchHistoryReducer,
  centerPoint: centerPointReducer,
  userLocation: userLocationReducer,
  promotionSections: promotionSectionsReducer,
  homepageSections: homepageSectionsReducer,
});

const persistMigrations = {
  1: (state: any) => {
    if (!state || typeof state !== "object") return state;
    const {
      banners: _banners,
      categories: _categories,
      promotionSections: _promotionSections,
      homepageSections: _homepageSections,
      promotedProducts: _promotedProducts,
      ...rest
    } = state;
    return rest;
  },
};

const persistConfig: PersistConfig<ReturnType<typeof rootReducer>> = {
  key: "root",
  version: 1,
  storage: AsyncStorage,
  migrate: createMigrate(persistMigrations, { debug: false }),
  whitelist: [
    "products",
    "cart",
    "orders",
    "searchHistory",
    "centerPoint",
    "userLocation",
  ], // Auth is persisted separately with its own config
  transforms: [
    productsPersistTransform,
    productsCachePruneTransform,
    homepageSectionsCachePruneTransform,
    promotedProductsCachePruneTransform,
    ordersCachePruneTransform,
  ],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      // Disable expensive immutability checks in development to improve
      // performance when working with large product lists. These checks are
      // already disabled in production builds.
      immutableCheck: false,
      serializableCheck: {
        ignoredActions: ["persist/PERSIST", "persist/REHYDRATE"],
        warnAfter: 128,
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
