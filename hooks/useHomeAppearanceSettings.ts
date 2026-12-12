import supabase from "@/constants/supabase";
import { useEffect, useState } from "react";

export const DEFAULT_COLORED_SECTION_COLOR = "#C5E8F5";

export interface HomeAppearanceSettings {
  id: string;
  singleton_key: boolean;
  colored_section_background_color: string;
  created_at: string;
  updated_at: string;
}

export interface UseHomeAppearanceSettingsResult {
  settings: HomeAppearanceSettings | null;
  coloredSectionBackgroundColor: string | null;
  isLoading: boolean;
  error: string | null;
}

export const useHomeAppearanceSettings =
  (): UseHomeAppearanceSettingsResult => {
    const [settings, setSettings] = useState<HomeAppearanceSettings | null>(
      null,
    );
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
      const fetchSettings = async () => {
        try {
          setIsLoading(true);
          setError(null);

          const { data, error: fetchError } = await supabase
            .from("home_appearance_settings")
            .select("*")
            .eq("singleton_key", true)
            .maybeSingle();

          if (fetchError) {
            throw fetchError;
          }

          setSettings((data as HomeAppearanceSettings) ?? null);
        } catch (err) {
          console.error("Error fetching home appearance settings:", err);
          setError(
            err instanceof Error
              ? err.message
              : "Failed to fetch home appearance settings",
          );
          setSettings(null);
        } finally {
          setIsLoading(false);
        }
      };

      fetchSettings();
    }, []);

    return {
      settings,
      coloredSectionBackgroundColor:
        settings?.colored_section_background_color || null,
      isLoading,
      error,
    };
  };
