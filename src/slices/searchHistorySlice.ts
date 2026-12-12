import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { logout } from "../actions/authActions";

export interface SearchHistoryItem {
  id: string;
  query: string;
  timestamp: number;
}

export interface SearchHistoryState {
  items: SearchHistoryItem[];
  loading: boolean;
  error: string | null;
}

const initialState: SearchHistoryState = {
  items: [],
  loading: false,
  error: null,
};

const searchHistorySlice = createSlice({
  name: "searchHistory",
  initialState,
  reducers: {
    addSearchQuery: (state, action: PayloadAction<string>) => {
      const query = action.payload.trim();

      // Don't add empty queries
      if (!query) return;

      // Remove existing entry with same query (if any)
      state.items = state.items.filter(
        (item) => item.query.toLowerCase() !== query.toLowerCase()
      );

      // Add new search query at the beginning
      const newItem: SearchHistoryItem = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        query,
        timestamp: Date.now(),
      };

      state.items.unshift(newItem);

      // Keep only the last 20 search queries
      if (state.items.length > 20) {
        state.items = state.items.slice(0, 20);
      }
    },

    removeSearchQuery: (state, action: PayloadAction<string>) => {
      const itemId = action.payload;
      state.items = state.items.filter((item) => item.id !== itemId);
    },

    clearSearchHistory: (state) => {
      state.items = [];
    },

    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },

    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout.fulfilled, () => initialState);
  },
});

// Selectors
export const selectSearchHistory = (state: {
  searchHistory: SearchHistoryState;
}) => state.searchHistory.items;

export const selectRecentSearches = (
  state: { searchHistory: SearchHistoryState },
  limit: number = 10
) => state.searchHistory.items.slice(0, limit);

export const selectSearchHistoryLoading = (state: {
  searchHistory: SearchHistoryState;
}) => state.searchHistory.loading;

export const selectSearchHistoryError = (state: {
  searchHistory: SearchHistoryState;
}) => state.searchHistory.error;

export const {
  addSearchQuery,
  removeSearchQuery,
  clearSearchHistory,
  setLoading,
  setError,
  clearError,
} = searchHistorySlice.actions;

export default searchHistorySlice.reducer;
