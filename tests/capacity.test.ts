import { describe, expect, it } from "vitest";
import { CapacityError, estimateCapacity } from "@/lib/capacity";

const config = { lines: 2, unitsPerLinePerDay: 10000, efficiencyPct: 80, workingDaysPerWeek: 6, maintenanceDays: 1, inspectionDays: 2 };

describe("capacity estimate", () => {
  it("calculates production days from real inputs", () => {
    const result = estimateCapacity(config, 16000);
    // 2 lines x 10000 x 0.8 = 16000 per day, so 16000 units take one day.
    expect(result.dailyCapacity).toBe(16000);
    expect(result.productionDays).toBe(1);
    expect(result.calendarDays).toBe(4);
    expect(result.utilizationPct).toBe(100);
  });

  it("rounds up a partial day", () => {
    const result = estimateCapacity(config, 16001);
    expect(result.productionDays).toBe(2);
    expect(result.calendarDays).toBe(5);
  });

  it("starts on a working day", () => {
    // 1 August 2026 is a Saturday; a six-day week works Saturday, so no shift.
    const saturday = new Date(Date.UTC(2026, 7, 1));
    expect(estimateCapacity(config, 1000, saturday).earliestStart?.toISOString().slice(0, 10)).toBe("2026-08-01");
    // A five-day week rests on Saturday, so the start moves to Monday.
    const fiveDay = estimateCapacity({ ...config, workingDaysPerWeek: 5 }, 1000, saturday);
    expect(fiveDay.earliestStart?.toISOString().slice(0, 10)).toBe("2026-08-03");
  });

  it("labels every result as preliminary", () => {
    expect(estimateCapacity(config, 1000).assumptions[0]).toMatch(/preliminary/i);
  });

  it("rejects missing or impossible factory data", () => {
    expect(() => estimateCapacity({ ...config, lines: 0 }, 1000)).toThrow(CapacityError);
    expect(() => estimateCapacity({ ...config, efficiencyPct: 0 }, 1000)).toThrow(/efficiency/i);
    expect(() => estimateCapacity(config, 0)).toThrow(/volume/i);
    expect(() => estimateCapacity({ ...config, maintenanceDays: -1 }, 1000)).toThrow(/negative/i);
  });
});
