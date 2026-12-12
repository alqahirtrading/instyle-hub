import {
  DEFAULT_PLACEMENT,
  getReferencedSectionId,
  isSectionPlacement,
  sectionPlacementValue,
} from "../constants/homepagePlacementAnchors";
import { HomepageSection } from "../src/types/homepageSections";

function sortSectionsAtAnchor(a: HomepageSection, b: HomepageSection): number {
  if (a.section_type === "urgent" && b.section_type !== "urgent") return -1;
  if (a.section_type !== "urgent" && b.section_type === "urgent") return 1;
  if (a.position !== b.position) return a.position - b.position;
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

/**
 * Normalize placements. Orphan `after_section:X` rows (parent not yet loaded)
 * are omitted — never remapped to end_of_feed — so they cannot teleport from
 * the bottom feed into a mid-page anchor when the parent arrives later.
 */
export function normalizeSectionPlacements(
  sections: HomepageSection[],
): HomepageSection[] {
  const ids = new Set(sections.map((section) => section.id));

  return sections
    .map((section) => {
      const raw = section.placement_after || DEFAULT_PLACEMENT;

      if (isSectionPlacement(raw)) {
        const refId = getReferencedSectionId(raw);
        if (!refId || !ids.has(refId)) {
          return null;
        }
      }

      return { ...section, placement_after: raw };
    })
    .filter((section): section is HomepageSection => section != null);
}

export function getSectionsForAnchor(
  sections: HomepageSection[],
  anchor: string,
): HomepageSection[] {
  return sections
    .filter((section) => (section.placement_after || DEFAULT_PLACEMENT) === anchor)
    .sort(sortSectionsAtAnchor);
}

export function buildSectionTreeNodes(
  sections: HomepageSection[],
  anchor: string,
): HomepageSection[] {
  const result: HomepageSection[] = [];
  const atAnchor = getSectionsForAnchor(sections, anchor);

  for (const section of atAnchor) {
    result.push(section);
    result.push(
      ...buildSectionTreeNodes(sections, sectionPlacementValue(section.id)),
    );
  }

  return result;
}
