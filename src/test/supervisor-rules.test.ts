import { describe, expect, it } from "vitest";
import {
  isValidZoomUrl,
  resolveNotificationDate,
  resolveZoomRecipients,
} from "@/lib/supervisor-rules";

describe("Supervisor Zoom rules", () => {
  it("accepts secure Zoom links only", () => {
    expect(isValidZoomUrl("https://zoom.us/j/12345678901")).toBe(true);
    expect(isValidZoomUrl("https://school.zoom.us/j/12345678901")).toBe(true);
    expect(isValidZoomUrl("http://zoom.us/j/12345678901")).toBe(false);
    expect(isValidZoomUrl("https://example.com/zoom")).toBe(false);
  });

  it("targets all assigned students or only selected assigned students", () => {
    const own = ["student-1", "student-2"];
    expect(resolveZoomRecipients("all", [], own)).toEqual(own);
    expect(resolveZoomRecipients("selected", ["student-2", "student-2", "outsider"], own)).toEqual([
      "student-2",
    ]);
  });

  it("supports immediate notification and requires a future scheduled date", () => {
    const now = Date.parse("2026-12-10T10:00:00.000Z");
    expect(resolveNotificationDate("now", undefined, now).date?.toISOString()).toBe(
      "2026-12-10T10:00:00.000Z",
    );
    expect(
      resolveNotificationDate("scheduled", "2026-12-10T11:30:00.000Z", now).date?.toISOString(),
    ).toBe("2026-12-10T11:30:00.000Z");
    expect(resolveNotificationDate("scheduled", "2026-12-10T09:59:00.000Z", now).error).toBe(
      "موعد الإشعار يجب أن يكون في المستقبل",
    );
  });
});
