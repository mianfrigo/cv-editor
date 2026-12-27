const DAY_MS = 86_400_000;

/**
 * How old a time is, as a heading: "Today", "Yesterday", "This week" (since Monday), then the month
 * for earlier in this year, then the year.
 */
export function ageLabel(time: string | number, now: Date): string {
  const d = new Date(time);
  // Rounded, so a day of 23 or 25 hours at a clock change still counts as one.
  const days = Math.round(
    (new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / DAY_MS,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days <= (now.getDay() + 6) % 7) return "This week";
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString("en", { month: "long" });
  return String(d.getFullYear());
}

/** Splits a list sorted newest first into its headings, keeping that order. */
export function groupVersions<T extends { createdAt: string }>(list: T[], now: Date) {
  const groups = new Map<string, T[]>();
  for (const v of list) {
    const label = ageLabel(v.createdAt, now);
    const items = groups.get(label);
    if (items) items.push(v);
    else groups.set(label, [v]);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}
