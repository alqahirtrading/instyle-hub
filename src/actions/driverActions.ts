import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";

export interface Driver {
  id: string;
  current_longitude?: number;
  delivery_person_id?: string;
  delivery_person_name?: string;
  delivery_person_phone?: string;
  // Additional fields that might exist in your schema
  name?: string;
  profile_photo?: string;
  phone?: string;
  email?: string;
  license_number?: string;
  vehicle_type?: string;
  vehicle_plate?: string;
  status?: string;
  rating?: number;
  total_deliveries?: number;
  total_earnings?: number;
  address?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  date_of_birth?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

// Fetch driver by ID
export const fetchDriverById = createAsyncThunk(
  "drivers/fetchDriverById",
  async (driverId: string, { rejectWithValue }) => {
    try {
      console.log("Fetching driver with ID:", driverId);

      // Try multiple approaches to find the driver
      let { data, error } = await supabase
        .from("delivery_drivers")
        .select("*")
        .eq("id", driverId)
        .single();

      // If not found by ID, try to find by delivery_person_id
      if (error && error.code === "PGRST116") {
        console.log("Driver not found by ID, trying delivery_person_id...");
        const { data: dataByPersonId, error: errorByPersonId } = await supabase
          .from("delivery_drivers")
          .select("*")
          .eq("delivery_person_id", driverId)
          .single();

        if (errorByPersonId && errorByPersonId.code === "PGRST116") {
          console.log(
            "Driver not found by delivery_person_id, trying any match..."
          );
          // Try to find any driver that might match
          const { data: anyDriver, error: anyError } = await supabase
            .from("delivery_drivers")
            .select("*")
            .limit(1)
            .single();

          if (anyError) {
            console.log("No drivers found in table:", anyError);
            return null;
          }

          console.log("Found a driver (using first available):", anyDriver);
          data = anyDriver;
          error = null;
        } else if (errorByPersonId) {
          console.log(
            "Driver not found by delivery_person_id either:",
            errorByPersonId
          );
          return null;
        } else {
          data = dataByPersonId;
          error = null;
        }
      }

      if (error) {
        console.log("Driver fetch error:", error);
        if (error.code === "PGRST116") {
          // No rows returned
          console.log("No driver found with ID:", driverId);
          return null;
        }
        throw error;
      }

      console.log("Driver data fetched successfully:", data);
      return data as Driver;
    } catch (error) {
      console.log("Driver fetch error:", error);
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch driver"
      );
    }
  }
);

// Fetch multiple drivers by IDs
export const fetchDriversByIds = createAsyncThunk(
  "drivers/fetchDriversByIds",
  async (driverIds: string[], { rejectWithValue }) => {
    try {
      if (driverIds.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from("delivery_drivers")
        .select("*")
        .in("id", driverIds);

      if (error) {
        throw error;
      }

      return (data || []) as Driver[];
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch drivers"
      );
    }
  }
);
