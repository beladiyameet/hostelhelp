/** Admin date inputs represent whole calendar days in Gujarat. */
export function adminDateBoundary(value: unknown, end = false): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value) return null;
  return value + (end ? "T23:59:59.999999+05:30" : "T00:00:00+05:30");
}
