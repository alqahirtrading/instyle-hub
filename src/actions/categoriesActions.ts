import { createAsyncThunk } from "@reduxjs/toolkit";
import supabase from "../../constants/supabase";
import { Category } from "../types/categories";

export const fetchCategories = createAsyncThunk<
  Category[],
  void,
  { rejectValue: string }
>("categories/fetchCategories", async (_, { rejectWithValue }) => {
  try {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, image, created_at, updated_at")
      .neq("status", "deleted")
      .order("name");

    if (error) {
      console.error("Error fetching categories:", error);
      return rejectWithValue(error.message);
    }

    return data || [];
  } catch (error) {
    console.error("Error fetching categories:", error);
    return rejectWithValue(
      error instanceof Error ? error.message : "Failed to fetch categories"
    );
  }
});
