import assert from "node:assert/strict";
import test from "node:test";
import { isWithinIndiaDailyWindow } from "./indiaActiveHours.mjs";

// 12:30 IST is 07:00 UTC. 11:30 IST is 06:00 UTC. 18:00 IST is 12:30 UTC.
// 18:01 IST is 12:31 UTC. Pakistan at 11:30 PKT is 12:00 IST (07:00 UTC).

test("12:00–18:00 India time is open at 12:30 IST", () => {
  assert.equal(
    isWithinIndiaDailyWindow("12:00", "18:00", new Date("2026-06-01T07:00:00.000Z")),
    true,
  );
});

test("the same window is closed at 11:30 IST", () => {
  assert.equal(
    isWithinIndiaDailyWindow("12:00:00", "18:00:00", new Date("2026-06-01T06:00:00.000Z")),
    false,
  );
});

test("6:00 PM India time is still inside a window that ends at 18:00", () => {
  assert.equal(
    isWithinIndiaDailyWindow("12:00", "18:00", new Date("2026-06-01T12:30:00.000Z")),
    true,
  );
});

test("one minute after 6:00 PM India time is outside", () => {
  assert.equal(
    isWithinIndiaDailyWindow("12:00", "18:00", new Date("2026-06-01T12:31:00.000Z")),
    false,
  );
});

test("a phone in Pakistan still follows India time", () => {
  // 11:30 in Pakistan (UTC+5) is 12:00 in India.
  assert.equal(
    isWithinIndiaDailyWindow("12:00", "18:00", new Date("2026-06-01T06:30:00.000Z")),
    true,
  );
});

test("missing hours do not hide the plan", () => {
  assert.equal(isWithinIndiaDailyWindow(null, null, new Date()), true);
});
