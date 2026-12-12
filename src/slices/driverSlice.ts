import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  Driver,
  fetchDriverById,
  fetchDriversByIds,
} from "../actions/driverActions";
import { logout } from "../actions/authActions";

interface DriverState {
  drivers: Driver[];
  loading: boolean;
  error: string | null;
}

const initialState: DriverState = {
  drivers: [],
  loading: false,
  error: null,
};

const driverSlice = createSlice({
  name: "drivers",
  initialState,
  reducers: {
    clearDrivers: (state) => {
      state.drivers = [];
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch driver by ID
    builder
      .addCase(fetchDriverById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchDriverById.fulfilled,
        (state, action: PayloadAction<Driver | null>) => {
          state.loading = false;
          console.log("Driver fetch fulfilled:", action.payload);
          if (action.payload) {
            // Check if driver already exists in the array
            const existingIndex = state.drivers.findIndex(
              (driver) => driver.id === action.payload!.id
            );
            if (existingIndex >= 0) {
              // Update existing driver
              console.log("Updating existing driver at index:", existingIndex);
              state.drivers[existingIndex] = action.payload!;
            } else {
              // Add new driver
              console.log("Adding new driver to state");
              state.drivers.push(action.payload!);
            }
          } else {
            console.log("No driver data received");
          }
        }
      )
      .addCase(fetchDriverById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch drivers by IDs
    builder
      .addCase(fetchDriversByIds.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchDriversByIds.fulfilled,
        (state, action: PayloadAction<Driver[]>) => {
          state.loading = false;
          // Merge new drivers with existing ones, avoiding duplicates
          const newDrivers = action.payload.filter(
            (newDriver) =>
              !state.drivers.some(
                (existingDriver) => existingDriver.id === newDriver.id
              )
          );
          state.drivers = [...state.drivers, ...newDrivers];
        }
      )
      .addCase(fetchDriversByIds.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(logout.fulfilled, () => initialState);
  },
});

export const { clearDrivers } = driverSlice.actions;
export default driverSlice.reducer;
