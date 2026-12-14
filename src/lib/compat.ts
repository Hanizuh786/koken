// Compatibility decision, as a pure function so it can be tested without a database.
// Rule: a "compatible" answer needs an engineering-approved record WITH approved evidence.
// Dimensions alone never produce a compatible answer.

export type CompatInput = {
  manufacturer: string;
  model: string;
  heatingTechnology?: string | null;
  stickLengthMm?: number | null;
  diameterMm?: number | null;
};

export type CompatEvidence = { title: string; approved: boolean; reference?: string | null };

export type CompatRecord = {
  id: string;
  deviceManufacturer: string;
  deviceModel: string;
  stickType: string;
  status: string; // COMPATIBLE | INCOMPATIBLE
  stickLengthMm?: number | null;
  toleranceMm?: number | null;
  limitations?: string | null;
  approvedAt: Date | null;
  lastValidatedAt?: Date | null;
  evidence: CompatEvidence[];
};

export type CompatOutcome = "COMPATIBLE" | "INCOMPATIBLE" | "INSUFFICIENT_EVIDENCE" | "REVIEW_REQUIRED";

export type CompatResult = {
  result: CompatOutcome;
  reasons: string[];
  recordId?: string;
  evidence: string[];
  validatedAt?: Date | null;
  limitations?: string | null;
};

const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

export function decideCompatibility(input: CompatInput, records: CompatRecord[]): CompatResult {
  if (!norm(input.manufacturer) || !norm(input.model)) {
    return {
      result: "INSUFFICIENT_EVIDENCE",
      reasons: ["Device manufacturer and model are both needed before a check can run."],
      evidence: [],
    };
  }

  const matches = records.filter(
    (record) => norm(record.deviceManufacturer) === norm(input.manufacturer) && norm(record.deviceModel) === norm(input.model),
  );

  if (matches.length === 0) {
    return {
      result: "INSUFFICIENT_EVIDENCE",
      reasons: [
        "No approved compatibility record exists for this device model.",
        "Similar dimensions are not evidence of compatibility.",
      ],
      evidence: [],
    };
  }

  const approved = matches.filter((record) => record.approvedAt);
  if (approved.length === 0) {
    return {
      result: "REVIEW_REQUIRED",
      reasons: ["A record exists for this device, but engineering has not approved it yet."],
      evidence: [],
    };
  }

  const record = [...approved].sort(
    (a, b) => (b.lastValidatedAt ?? b.approvedAt ?? new Date(0)).getTime() - (a.lastValidatedAt ?? a.approvedAt ?? new Date(0)).getTime(),
  )[0];

  const evidence = record.evidence.filter((item) => item.approved);
  const base = { recordId: record.id, evidence: evidence.map((item) => item.title), validatedAt: record.lastValidatedAt ?? record.approvedAt, limitations: record.limitations ?? null };

  if (record.status !== "COMPATIBLE" && record.status !== "INCOMPATIBLE") {
    return { ...base, result: "REVIEW_REQUIRED", reasons: ["The approved record has an unexpected status. Engineering review is required."] };
  }

  if (record.status === "INCOMPATIBLE") {
    return {
      ...base,
      result: "INCOMPATIBLE",
      reasons: ["The approved record states that this stick type is not compatible with the device.", record.limitations ?? ""].filter(Boolean),
    };
  }

  if (evidence.length === 0) {
    return {
      ...base,
      result: "INSUFFICIENT_EVIDENCE",
      reasons: ["The approved record has no approved evidence document, so compatibility cannot be confirmed."],
    };
  }

  const reasons: string[] = ["An engineering-approved compatibility record exists for this device model."];

  if (input.stickLengthMm != null && record.stickLengthMm != null) {
    const allowed = record.toleranceMm ?? 0;
    const diff = Math.abs(input.stickLengthMm - record.stickLengthMm);
    if (diff > allowed) {
      return {
        ...base,
        result: "REVIEW_REQUIRED",
        reasons: [
          ...reasons,
          `The submitted stick length is ${diff.toFixed(1)} mm from the validated specification (allowed tolerance ${allowed} mm).`,
        ],
      };
    }
    reasons.push(`Stick length is within the validated tolerance of ${allowed} mm.`);
  }

  if (norm(input.heatingTechnology) && record.stickType) {
    const recordTech = norm(record.stickType);
    if (recordTech.includes("heated") && norm(input.heatingTechnology).includes("laser")) {
      return {
        ...base,
        result: "REVIEW_REQUIRED",
        reasons: [...reasons, "The device uses a heating technology that the validated record does not cover."],
      };
    }
  }

  return { ...base, result: "COMPATIBLE", reasons };
}

export const OUTCOME_LABELS: Record<CompatOutcome, string> = {
  COMPATIBLE: "Verified compatible",
  INCOMPATIBLE: "Verified incompatible",
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
  REVIEW_REQUIRED: "Engineering review required",
};
