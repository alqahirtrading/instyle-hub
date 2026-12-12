function isHttpUrl(s: string): boolean {
  const t = s.trim().toLowerCase();
  return t.startsWith("https://") || t.startsWith("http://");
}

/**
 * Coerce products.image_urls from Supabase/JSON into a clean string[] of http(s) URLs.
 * Handles JSON-in-string, sparse arrays, and object-shaped JSON.
 */
export function normalizeProductImageUrls(raw: unknown): string[] {
  if (raw == null) return [];

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        return normalizeProductImageUrls(JSON.parse(trimmed) as unknown);
      } catch {
        return isHttpUrl(trimmed) ? [trimmed] : [];
      }
    }
    return isHttpUrl(trimmed) ? [trimmed] : [];
  }

  if (Array.isArray(raw)) {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of raw) {
      if (typeof entry !== "string") continue;
      const t = entry.trim();
      if (!t || !isHttpUrl(t) || seen.has(t)) continue;
      seen.add(t);
      out.push(t);
    }
    return out;
  }

  if (typeof raw === "object") {
    return normalizeProductImageUrls(Object.values(raw as Record<string, unknown>));
  }

  return [];
}
