export const DEFAULT_PLACEMENT = "end_of_feed";

export const SECTION_PLACEMENT_PREFIX = "after_section:";

export const SYSTEM_PLACEMENT_ANCHORS = [
  { value: "after_quick_deals", label: "After Quick Deal badges" },
  { value: "after_search", label: "After search bar" },
  { value: "after_top_ad_strip", label: "After top ad strip" },
  { value: "after_main_banner", label: "After main banner carousel" },
  { value: "after_stacked_ads", label: "After stacked promo ads (below carousel)" },
  { value: "after_promo_offers", label: "After promo offers (Offers For You)" },
  { value: "after_spotlight", label: "After In the spotlight" },
  { value: DEFAULT_PLACEMENT, label: "Bottom of home feed (default)" },
] as const;

export function sectionPlacementValue(sectionId: string): string {
  return `${SECTION_PLACEMENT_PREFIX}${sectionId}`;
}

export function isSectionPlacement(value: string): boolean {
  return value.startsWith(SECTION_PLACEMENT_PREFIX);
}

export function getReferencedSectionId(value: string): string | null {
  if (!isSectionPlacement(value)) return null;
  return value.slice(SECTION_PLACEMENT_PREFIX.length);
}
