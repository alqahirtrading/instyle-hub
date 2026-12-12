import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { PromotedProduct } from "../types/promotedProducts";

export const fetchPromotedProducts = createAsyncThunk<
  PromotedProduct[],
  void,
  { rejectValue: string }
>("promotedProducts/fetchPromotedProducts", async (_, { rejectWithValue }) => {
  try {
    const { data, error } = await supabase
      .from("promote_products")
      .select(
        `
        *,
        product:products(
          id,
          name,
          price,
          image_urls,
          description,
          category_id,
          user_id
        )
      `
      )
      .eq("is_active", true)
      .lte("start_time", new Date().toISOString())
      .gte("end_time", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching promoted products:", error);
      return rejectWithValue(error.message);
    }

    return data || [];
  } catch (error) {
    console.error("Error fetching promoted products:", error);
    return rejectWithValue(
      error instanceof Error
        ? error.message
        : "Failed to fetch promoted products"
    );
  }
});
