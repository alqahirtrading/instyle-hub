import supabase from "../../constants/supabase";

async function findCategoryIdByName(title: string): Promise<string | null> {
  const trimmed = title.trim();
  if (!trimmed) return null;

  const { data } = await supabase
    .from("categories")
    .select("id")
    .ilike("name", trimmed)
    .neq("status", "deleted")
    .limit(1)
    .maybeSingle();

  return data?.id ?? null;
}

/**
 * Homepage rails (especially urgent delivery) only pin a small featured set.
 * View All should list the matching category catalog when the section title
 * is a category name (e.g. Grocery, Fashion, Beauty).
 *
 * Runs urgent / section / title-hint lookups in parallel to cut View All latency.
 */
export async function findCategoryIdForHomepageSection(
  sectionId: string,
  titleHint?: string,
): Promise<string | null> {
  const hint = titleHint?.trim() || "";

  const [urgentResult, sectionResult, hintMatch] = await Promise.all([
    supabase
      .from("urgent_delivery")
      .select("id")
      .eq("id", sectionId)
      .maybeSingle(),
    supabase
      .from("homepage_sections")
      .select("id, title, category_id")
      .eq("id", sectionId)
      .maybeSingle(),
    hint ? findCategoryIdByName(hint) : Promise.resolve(null),
  ]);

  // Urgent delivery plans resolve products via junction tables, not title→category.
  if (urgentResult.data) {
    return null;
  }

  const homepageSection = sectionResult.data;
  if (homepageSection?.category_id) {
    return homepageSection.category_id;
  }

  if (hintMatch) {
    return hintMatch;
  }

  const sectionTitle = homepageSection?.title?.trim();
  if (sectionTitle && sectionTitle.toLowerCase() !== hint.toLowerCase()) {
    return findCategoryIdByName(sectionTitle);
  }

  return null;
}
