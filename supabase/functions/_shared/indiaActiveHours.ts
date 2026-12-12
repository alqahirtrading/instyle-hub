/** Urgent delivery hours are chosen in India time, not the viewer's timezone. */
export const INDIA_TIME_ZONE = "Asia/Kolkata";

export function parseClockMinutes(value: unknown): number | null {
  if (value == null || value === "") return null;
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/** India is UTC+5:30 all year. The runtime timezone database is not used. */
const INDIA_OFFSET_MINUTES = 5 * 60 + 30;

export function indiaMinutesNow(date = new Date()): number {
  const utcMinutes = Math.floor(date.getTime() / 60000);
  const indiaMinutes = utcMinutes + INDIA_OFFSET_MINUTES;
  return ((indiaMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
}

export function isWithinIndiaDailyWindow(
  start: unknown,
  end: unknown,
  now = new Date(),
): boolean {
  const startMin = parseClockMinutes(start);
  const endMin = parseClockMinutes(end);
  if (startMin == null || endMin == null) return true;
  const current = indiaMinutesNow(now);
  if (startMin === endMin) return true;
  if (startMin < endMin) return current >= startMin && current <= endMin;
  return current >= startMin || current <= endMin;
}
