import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeIntegerYTicks,
  formatChartAxisDate,
  formatChartFullDate,
  parseAnalyticsDayKey,
  selectAxisTickIndices,
} from "../src/lib/analytics/chart-format";

describe("Phase 4.6.2 chart date formatting & scale helpers", () => {
  it("parses PostgreSQL date strings, midnight UTC timestamps, and ISO timestamps safely", () => {
    assert.deepEqual(parseAnalyticsDayKey("2026-11-24"), {
      year: 2026,
      month: 11,
      day: 24,
      key: "2026-11-24",
    });
    assert.deepEqual(parseAnalyticsDayKey("2026-11-24 00:00:00+00"), {
      year: 2026,
      month: 11,
      day: 24,
      key: "2026-11-24",
    });
    assert.deepEqual(parseAnalyticsDayKey("2026-12-04T00:00:00.000Z"), {
      year: 2026,
      month: 12,
      day: 4,
      key: "2026-12-04",
    });
    // Non-midnight UTC timestamp (20:00Z = next day 01:30 IST)
    assert.deepEqual(parseAnalyticsDayKey("2026-12-31T20:00:00Z"), {
      year: 2027,
      month: 1,
      day: 1,
      key: "2027-01-01",
    });
    assert.equal(parseAnalyticsDayKey("not-a-date"), null);
    assert.equal(parseAnalyticsDayKey("2026-02-30"), null);
  });

  it("formats axis labels and full tooltip/table dates consistently", () => {
    assert.equal(formatChartAxisDate("2026-11-24 00:00:00+00"), "24 Nov");
    assert.equal(formatChartAxisDate("2026-12-04 00:00:00+00"), "4 Dec");
    assert.equal(formatChartAxisDate("2026-12-23"), "23 Dec");

    assert.equal(formatChartFullDate("2026-12-19 00:00:00+00"), "19 Dec 2026");
    assert.equal(formatChartFullDate("2026-11-24 00:00:00+00"), "24 Nov 2026");
    assert.equal(formatChartFullDate("2027-01-01"), "1 Jan 2027");
  });

  it("generates strictly increasing unique integer Y-axis ticks", () => {
    const assertValidTicks = (max: number, expectedTopMin: number) => {
      const ticks = computeIntegerYTicks(max);
      assert.equal(ticks[0], 0);
      assert.ok(ticks[ticks.length - 1] >= expectedTopMin);
      assert.equal(new Set(ticks).size, ticks.length, `duplicate ticks for max=${max}: ${ticks}`);
      for (let i = 0; i < ticks.length; i++) {
        assert.ok(Number.isInteger(ticks[i]), `non-integer tick for max=${max}: ${ticks[i]}`);
        if (i > 0) assert.ok(ticks[i] > ticks[i - 1], `non-increasing ticks for max=${max}`);
      }
    };

    assert.deepEqual(computeIntegerYTicks(0), [0, 1]);
    assert.deepEqual(computeIntegerYTicks(1), [0, 1]);
    assert.deepEqual(computeIntegerYTicks(2), [0, 1, 2]);
    assert.deepEqual(computeIntegerYTicks(5), [0, 1, 2, 3, 4, 5]);
    assertValidTicks(12, 12);
    assertValidTicks(37, 37);
    assertValidTicks(140, 140);
  });

  it("selects evenly spaced X-axis tick indices preserving first and last dates", () => {
    assert.deepEqual(selectAxisTickIndices(0, 6), []);
    assert.deepEqual(selectAxisTickIndices(1, 6), [0]);
    assert.deepEqual(selectAxisTickIndices(7, 7), [0, 1, 2, 3, 4, 5, 6]);

    const d30Desktop = selectAxisTickIndices(30, 6);
    assert.equal(d30Desktop[0], 0);
    assert.equal(d30Desktop[d30Desktop.length - 1], 29);
    assert.ok(d30Desktop.length <= 6);

    const d90Mobile = selectAxisTickIndices(90, 3);
    assert.deepEqual(d90Mobile, [0, 45, 89]);
  });
});
