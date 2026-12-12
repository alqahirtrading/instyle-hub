/** Urgent delivery hours are chosen in India time, not the phone's timezone. */
export const INDIA_TIME_ZONE = "Asia/Kolkata";

export function parseClockMinutes(value) {
  if (value == null || value === "") return null;
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/** India is UTC+5:30 all year. The phone's timezone database is not used. */
const INDIA_OFFSET_MINUTES = 5 * 60 + 30;

/** Minutes since midnight in Asia/Kolkata. */
export function indiaMinutesNow(date = new Date()) {
  const utcMinutes = Math.floor(date.getTime() / 60000);
  const indiaMinutes = utcMinutes + INDIA_OFFSET_MINUTES;
  return ((indiaMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
}

/**
 * Daily window in India time. Missing times mean the plan is not limited by
 * hour. The end minute is included, so 18:00 is still available at 6:00 PM IST.
 * A window that passes midnight (22:00–02:00) stays open across that night.
 */
export function isWithinIndiaDailyWindow(start, end, now = new Date()) {
  const startMin = parseClockMinutes(start);
  const endMin = parseClockMinutes(end);
  if (startMin == null || endMin == null) return true;
  const current = indiaMinutesNow(now);
  if (startMin === endMin) return true;
  if (startMin < endMin) return current >= startMin && current <= endMin;
  return current >= startMin || current <= endMin;
}
