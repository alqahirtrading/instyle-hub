import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { Banner } from "../types/banners";

export const fetchBanners = createAsyncThunk<
  Banner[],
  void,
  { rejectValue: string }
>("banners/fetchBanners", async (_, { rejectWithValue }) => {
  try {
    // Select all fields including category_id, category_name, merchant_id, merchant_name
    const { data, error } = await supabase
      .from("banners")
      .select("*")
      .eq("is_active", true)
      .lte("start_date", new Date().toISOString())
      .gte("end_date", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching banners:", error);
      return rejectWithValue(error.message);
    }

    return data || [];
  } catch (error) {
    console.error("Error fetching banners:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch banners"
    );
  }
});
