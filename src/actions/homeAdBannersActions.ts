import supabase from "../../constants/supabase";
import { HomeAdBanner } from "../types/homeAdBanners";

export async function fetchActiveHomeAdBanners(): Promise<HomeAdBanner[]> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("home_ad_banners")
    .select("*")
    .eq("is_active", true)
    .lte("start_time", now)
    .gte("end_time", now)
    .order("placement", { ascending: true })
    .order("position", { ascending: true });

  if (error) {
    throw error;
  }

  return data || [];
}
