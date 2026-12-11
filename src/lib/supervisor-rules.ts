export function isValidZoomUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      (host === "zoom.us" ||
        host.endsWith(".zoom.us") ||
        host === "zoom.com" ||
        host.endsWith(".zoom.com"))
    );
  } catch {
    return false;
  }
}

export function resolveZoomRecipients(
  target: "all" | "selected",
  selectedIds: string[],
  ownIds: string[],
) {
  return target === "all" ? ownIds : [...new Set(selectedIds)].filter((id) => ownIds.includes(id));
}

export function resolveNotificationDate(
  mode: "now" | "scheduled",
  rawDate: string | undefined,
  now = Date.now(),
): { date: Date; error?: never } | { date?: never; error: string } {
  const date = mode === "scheduled" ? new Date(rawDate ?? "") : new Date(now);
  if (Number.isNaN(date.getTime())) return { error: "حدّد تاريخ ووقت الإشعار" };
  if (mode === "scheduled" && date.getTime() <= now)
    return { error: "موعد الإشعار يجب أن يكون في المستقبل" };
  return { date };
}
