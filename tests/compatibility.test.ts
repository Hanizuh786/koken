import { describe, expect, it } from "vitest";
import { decideCompatibility, type CompatRecord } from "@/lib/compat";

const approved = (over: Partial<CompatRecord> = {}): CompatRecord => ({
  id: "rec-1",
  deviceManufacturer: "ACME",
  deviceModel: "X1",
  stickType: "Heated tobacco stick, 45 mm",
  status: "COMPATIBLE",
  stickLengthMm: 45,
  toleranceMm: 0.5,
  limitations: "Only the 45 mm specification",
  approvedAt: new Date("2026-01-10"),
  lastValidatedAt: new Date("2026-06-01"),
  evidence: [{ title: "Test report", approved: true }],
  ...over,
});

describe("compatibility decisions", () => {
  it("gives no answer when the device has no record", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "Z9" }, [approved()]);
    expect(result.result).toBe("INSUFFICIENT_EVIDENCE");
    expect(result.reasons.join(" ")).toMatch(/similar dimensions/i);
  });

  it("refuses a device that is similar only by name fragment", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "X10" }, [approved()]);
    expect(result.result).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("sends an unapproved record to review", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "X1" }, [approved({ approvedAt: null })]);
    expect(result.result).toBe("REVIEW_REQUIRED");
  });

  it("does not confirm compatibility without approved evidence", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "X1" }, [approved({ evidence: [{ title: "Draft", approved: false }] })]);
    expect(result.result).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("confirms a matching device with approved evidence", () => {
    const result = decideCompatibility({ manufacturer: "acme", model: "x1", stickLengthMm: 45.2 }, [approved()]);
    expect(result.result).toBe("COMPATIBLE");
    expect(result.evidence).toEqual(["Test report"]);
    expect(result.recordId).toBe("rec-1");
  });

  it("sends a stick outside the tolerance to engineering review", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "X1", stickLengthMm: 47 }, [approved()]);
    expect(result.result).toBe("REVIEW_REQUIRED");
    expect(result.reasons.join(" ")).toMatch(/outside|from the validated/i);
  });

  it("reports a known incompatible device", () => {
    const result = decideCompatibility({ manufacturer: "ACME", model: "X1" }, [approved({ status: "INCOMPATIBLE" })]);
    expect(result.result).toBe("INCOMPATIBLE");
  });

  it("needs both manufacturer and model", () => {
    const result = decideCompatibility({ manufacturer: "", model: "X1" }, [approved()]);
    expect(result.result).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("ignores case and padding in device names", () => {
    const result = decideCompatibility({ manufacturer: "  AcMe ", model: " X1 " }, [approved()]);
    expect(result.result).toBe("COMPATIBLE");
  });
});
