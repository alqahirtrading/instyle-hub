import { router } from "expo-router";
import { HomepageSection } from "../types/homepageSections";
import { pushOnce } from "./navigateOnce";

/**
 * Route params for homepage "View All" → SearchResults.
 * Passes categoryId when known so SearchResults can skip a serial lookup.
 */
export function homepageViewAllParams(section: HomepageSection): {
  homepageSectionId: string;
  searchQuery: string;
  categoryId?: string;
} {
  const categoryId = section.category_id || section.categoryIds?.[0];
  return {
    homepageSectionId: section.id,
    searchQuery: section.title,
    ...(categoryId ? { categoryId } : {}),
  };
}

/** Instant View All navigation with double-tap protection. */
export function navigateHomepageViewAll(section: HomepageSection): boolean {
  return pushOnce(router, {
    pathname: "/SearchResults",
    params: homepageViewAllParams(section),
  });
}
