const MONTH_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface ParsedDay {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  key: string; // YYYY-MM-DD
}

const PURE_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PG_MIDNIGHT_UTC_RE =
  /^(\d{4})-(\d{2})-(\d{2})[ T]00:00:00(?:\.0+)?(?:Z|\+00(?::?00)?)$/i;

/**
 * Deterministically parses a daily analytics bucket date from PostgreSQL
 * (`2026-11-24`, `2026-11-24 00:00:00+00`, `2026-11-24T00:00:00Z`) or a full
 * ISO timestamp (converted into `Asia/Kolkata` calendar day).
 */
export function parseAnalyticsDayKey(raw: string): ParsedDay | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const bucketMatch = PURE_DATE_RE.exec(trimmed) ?? PG_MIDNIGHT_UTC_RE.exec(trimmed);
  if (bucketMatch) {
    const year = Number(bucketMatch[1]);
    const month = Number(bucketMatch[2]);
    const day = Number(bucketMatch[3]);
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      !Number.isInteger(day) ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31
    ) {
      return null;
    }
    const verify = new Date(Date.UTC(year, month - 1, day));
    if (
      verify.getUTCFullYear() !== year ||
      verify.getUTCMonth() !== month - 1 ||
      verify.getUTCDate() !== day
    ) {
      return null;
    }
    return {
      year,
      month,
      day,
      key: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    };
  }

  // Fallback for genuine non-midnight ISO timestamps: convert to IST calendar day.
  const normalized = trimmed.includes(" ") && !trimmed.includes("T")
    ? trimmed.replace(" ", "T")
    : trimmed;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(dt);

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  return {
    year,
    month,
    day,
    key: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

/** Formats axis labels deterministically as "24 Nov", "4 Dec", "23 Dec". */
export function formatChartAxisDate(raw: string): string {
  const parsed = parseAnalyticsDayKey(raw);
  if (!parsed) return raw;
  return `${parsed.day} ${MONTH_SHORT_EN[parsed.month - 1]}`;
}

/** Formats tooltip & daily table labels deterministically as "19 Dec 2026". */
export function formatChartFullDate(raw: string): string {
  const parsed = parseAnalyticsDayKey(raw);
  if (!parsed) return raw;
  return `${parsed.day} ${MONTH_SHORT_EN[parsed.month - 1]} ${parsed.year}`;
}

/**
 * Generates strictly increasing, unique, evenly spaced integer Y-axis ticks
 * for count-based analytics (never produces duplicate ticks like 0, 1, 1).
 */
export function computeIntegerYTicks(maxValue: number): number[] {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? Math.ceil(maxValue) : 0;

  if (safeMax <= 1) return [0, 1];
  if (safeMax === 2) return [0, 1, 2];
  if (safeMax === 3) return [0, 1, 2, 3];
  if (safeMax === 4) return [0, 2, 4];
  if (safeMax === 5) return [0, 1, 2, 3, 4, 5];

  const targetSteps = 4;
  const roughStep = safeMax / targetSteps;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;

  let stepMultiplier = 1;
  if (normalized <= 1) stepMultiplier = 1;
  else if (normalized <= 2) stepMultiplier = 2;
  else if (normalized <= 2.5) stepMultiplier = 2.5;
  else if (normalized <= 5) stepMultiplier = 5;
  else stepMultiplier = 10;

  let step = Math.max(1, Math.round(stepMultiplier * magnitude));
  if (step === 0) step = 1;

  const top = Math.ceil(safeMax / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) {
    ticks.push(v);
  }
  return ticks;
}

/**
 * Selects evenly spaced unique X-axis label indices for `length` daily points,
 * always keeping the first (0) and last (length - 1) indices when length > 1.
 */
export function selectAxisTickIndices(length: number, maxLabels: number): number[] {
  if (!Number.isInteger(length) || length <= 0) return [];
  if (length === 1) return [0];
  const capped = Math.max(2, Math.floor(maxLabels));
  if (length <= capped) {
    return Array.from({ length }, (_, i) => i);
  }

  const indices = new Set<number>([0, length - 1]);
  const gaps = capped - 1;
  for (let i = 1; i < gaps; i++) {
    indices.add(Math.round((i * (length - 1)) / gaps));
  }
  return Array.from(indices).sort((a, b) => a - b);
}
