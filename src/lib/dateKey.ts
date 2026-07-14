/**
 * Local calendar-day key helpers for the casino tracker.
 *
 * Completion state is stored against a `YYYY-MM-DD` key derived from the user's
 * LOCAL time. When the local day changes, the stored key no longer matches and
 * completions are treated as reset — this works correctly even if the site was
 * closed overnight, because the comparison happens at read time.
 */
export function localDayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatLongDate(d: Date = new Date()): string {
  try {
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return localDayKey(d);
  }
}
