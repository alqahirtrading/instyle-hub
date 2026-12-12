import { Router, Href } from "expo-router";

let lockUntil = 0;

/**
 * Prevent stacked navigations when the user mashes a button while the
 * JS thread is busy (home carousels, image decode, etc.).
 */
export function pushOnce(
  router: Pick<Router, "push">,
  href: Href,
  lockMs = 1200,
): boolean {
  const now = Date.now();
  if (now < lockUntil) {
    return false;
  }
  lockUntil = now + lockMs;
  router.push(href);
  return true;
}
