import { Image, ImageContentFit, ImageProps, ImageStyle } from "expo-image";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleProp } from "react-native";
import {
  toSupabaseThumbnailUrl,
  type ResizeOptions,
} from "../src/utils/supabaseImage";

type RemoteImageProps = {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  contentPosition?: ImageProps["contentPosition"];
  recyclingKey?: string;
  backgroundColor?: string;
  transition?: number;
  /** Resized URL to try first. The original file is used when that request fails. */
  thumb?: ResizeOptions | false;
  onExhausted?: () => void;
  pointerEvents?: "none" | "auto" | "box-none" | "box-only";
};

/**
 * Homepage images request a Supabase render URL first. On a fresh install that
 * URL is generated on demand and often fails before any disk cache exists.
 * Falling through once to the original file, then retrying, is what makes the
 * picture show without requiring the app to be closed and reopened.
 */
export default function RemoteImage({
  uri,
  style,
  contentFit = "cover",
  contentPosition,
  recyclingKey,
  backgroundColor,
  transition,
  thumb,
  onExhausted,
  pointerEvents,
}: RemoteImageProps) {
  const original = typeof uri === "string" ? uri.trim() : "";
  const thumbKey = thumb === false ? "" : JSON.stringify(thumb ?? {});
  const thumbRef = useRef(thumb);
  thumbRef.current = thumb;
  const resized = useMemo(() => {
    const options = thumbRef.current;
    if (!original || options === false) return "";
    const next = toSupabaseThumbnailUrl(original, options);
    return next && next !== original ? next : "";
  }, [original, thumbKey]);

  const candidates = useMemo(
    () => (resized ? [resized, original] : original ? [original] : []),
    [resized, original],
  );

  const [index, setIndex] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const indexRef = useRef(0);
  const retries = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exhausted = useRef(false);
  const requestId = useRef(0);

  useEffect(() => {
    indexRef.current = 0;
    retries.current = 0;
    exhausted.current = false;
    requestId.current += 1;
    setIndex(0);
    setRetryNonce(0);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [original, resized]);

  if (candidates.length === 0) return null;

  const active =
    candidates[Math.min(index, candidates.length - 1)] ?? candidates[0];
  const requestAtRender = requestId.current;
  const sourceUri =
    retryNonce > 0
      ? `${active}${active.includes("?") ? "&" : "?"}retry=${retryNonce}`
      : active;

  return (
    <Image
      pointerEvents={pointerEvents}
      source={{ uri: sourceUri }}
      style={style}
      contentFit={contentFit}
      contentPosition={contentPosition}
      cachePolicy="memory-disk"
      backgroundColor={backgroundColor}
      transition={transition}
      recyclingKey={`${recyclingKey ?? original}-${index}-${retryNonce}`}
      onError={() => {
        if (requestId.current !== requestAtRender) return;
        requestId.current += 1;
        const next = indexRef.current + 1;
        if (next < candidates.length) {
          indexRef.current = next;
          setIndex(next);
          return;
        }
        if (retries.current >= 2 || timer.current) {
          if (!exhausted.current) {
            exhausted.current = true;
            onExhausted?.();
          }
          return;
        }
        timer.current = setTimeout(() => {
          timer.current = null;
          retries.current += 1;
          indexRef.current = 0;
          requestId.current += 1;
          setIndex(0);
          setRetryNonce((value) => value + 1);
        }, 800);
      }}
    />
  );
}
