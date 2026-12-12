import { useEffect, useMemo, useState } from "react";
import supabase from "../constants/supabase";
import { Subcategory } from "../src/types/categories";

function normalizeCategoryIds(
  categoryId?: string | null,
  categoryIds?: string | string[] | null,
): string[] {
  const fromList: string[] = [];
  if (Array.isArray(categoryIds)) {
    categoryIds.forEach((id) => {
      const trimmed = String(id ?? "").trim();
      if (trimmed) fromList.push(trimmed);
    });
  } else if (typeof categoryIds === "string" && categoryIds.trim()) {
    categoryIds.split(",").forEach((id) => {
      const trimmed = id.trim();
      if (trimmed) fromList.push(trimmed);
    });
  }

  if (fromList.length > 0) {
    return Array.from(new Set(fromList));
  }

  const single = String(categoryId ?? "").trim();
  return single ? [single] : [];
}

export const useSubcategories = (
  categoryId?: string | null,
  categoryIds?: string | string[] | null,
) => {
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedIds = useMemo(
    () => normalizeCategoryIds(categoryId, categoryIds),
    [categoryId, categoryIds],
  );
  const resolvedKey = resolvedIds.join(",");

  useEffect(() => {
    const fetchSubcategories = async () => {
      if (resolvedIds.length === 0) {
        setSubcategories([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let query = supabase
          .from("subcategories")
          .select("id, name, category_id, image, created_at, updated_at")
          .neq("status", "deleted")
          .order("name");

        query =
          resolvedIds.length === 1
            ? query.eq("category_id", resolvedIds[0])
            : query.in("category_id", resolvedIds);

        const { data, error: fetchError } = await query;

        if (fetchError) {
          console.error("Error fetching subcategories:", fetchError);
          setError(fetchError.message);
          setSubcategories([]);
        } else {
          setSubcategories(data || []);
        }
      } catch (err) {
        console.error("Error fetching subcategories:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch subcategories",
        );
        setSubcategories([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSubcategories();
  }, [resolvedKey]);

  return {
    subcategories,
    loading,
    error,
  };
};
