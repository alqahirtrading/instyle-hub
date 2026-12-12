export type ResizeOptions = {
  width?: number;
  height?: number;
  quality?: number; // 1-100
  /** Defaults to Supabase "cover" (crops). Use "contain" for full creatives. */
  resize?: "cover" | "contain" | "fill";
};

/**
 * Convert a Supabase Storage public object URL into a resized "render" URL.
 *
 * Input:
 *  https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<path>
 * Output:
 *  https://<ref>.supabase.co/storage/v1/render/image/public/<bucket>/<path>?width=400&quality=70
 *
 * If the URL doesn't match the expected pattern, returns the original URL.
 */
export function toSupabaseThumbnailUrl(
  url: string | null | undefined,
  { width, height, quality = 70, resize }: ResizeOptions = {},
): string {
  if (!url) return "";
  if (typeof url !== "string") return "";
  if (!url.includes("/storage/v1/object/public/")) return url;

  const base = url.replace(
    "/storage/v1/object/public/",
    "/storage/v1/render/image/public/",
  );

  const params = new URLSearchParams();
  if (width != null) params.set("width", String(Math.max(1, Math.round(width))));
  if (height != null)
    params.set("height", String(Math.max(1, Math.round(height))));
  if (resize) params.set("resize", resize);
  if (quality != null) {
    params.set(
      "quality",
      String(Math.min(100, Math.max(1, Math.round(quality)))),
    );
  }

  const query = params.toString();
  if (!query) return base;

  // Preserve any existing query string by appending.
  return base.includes("?") ? `${base}&${query}` : `${base}?${query}`;
}

