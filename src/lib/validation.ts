import { z } from "zod";

// One schema per form, used by both the client and the server. Server code must parse again.

const text = (min = 1, max = 4000) => z.string().trim().min(min).max(max);

export const registerSchema = z.object({
  name: text(2, 120),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z
    .string()
    .min(12, "Use at least 12 characters")
    .max(200)
    .regex(/[A-Za-z]/, "Add a letter")
    .regex(/[0-9]/, "Add a number"),
  jobTitle: text(2, 120).optional().or(z.literal("")),
  organizationName: text(2, 200),
  country: text(2, 120),
  registrationNumber: text(2, 80).optional().or(z.literal("")),
  website: z.string().trim().url().max(300).optional().or(z.literal("")),
  industry: text(2, 120).optional().or(z.literal("")),
  consent: z.literal("on"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export const verificationSchema = z.object({
  legalContactName: text(2, 160),
  legalContactEmail: z.string().trim().toLowerCase().email().max(200),
  registrationNumber: text(2, 80),
  website: z.string().trim().url().max(300).optional().or(z.literal("")),
  note: text(10, 2000),
});

export const capabilitySchema = z.object({
  name: text(3, 160),
  category: text(2, 80),
  description: text(30, 4000),
  applicableStandards: text(2, 300).optional().or(z.literal("")),
  documentNote: text(2, 500).optional().or(z.literal("")),
});

export const compatCheckSchema = z.object({
  manufacturer: text(2, 120),
  model: text(1, 120),
  heatingTechnology: text(2, 120).optional().or(z.literal("")),
  stickLengthMm: z.coerce.number().min(10).max(120).optional(),
  diameterMm: z.coerce.number().min(3).max(20).optional(),
  notes: text(2, 1000).optional().or(z.literal("")),
});

export const capacitySchema = z.object({
  volume: z.coerce.number().int().min(1).max(5_000_000_000),
  startDate: z.string().trim().optional().or(z.literal("")),
});

export const projectSchema = z.object({
  category: text(2, 80),
  services: z.array(text(2, 80)).min(1).max(10),
  targetJurisdiction: text(2, 120),
  estimatedAnnualVolume: z.coerce.number().int().min(1).max(5_000_000_000).optional(),
  timeline: text(2, 120).optional().or(z.literal("")),
  regulatoryNotes: text(2, 2000).optional().or(z.literal("")),
  contactName: text(2, 160),
  contactRole: text(2, 120).optional().or(z.literal("")),
  notes: text(2, 4000).optional().or(z.literal("")),
});

export const inquirySchema = z.object({
  subject: text(4, 200),
  category: text(2, 80),
  message: text(20, 4000),
});

export const meetingSchema = z.object({
  preferredAt: z.string().trim().min(10).max(40),
  durationMins: z.coerce.number().int().min(15).max(120).default(30),
  mode: z.enum(["ONLINE", "PHONE", "ON_SITE"]).default("ONLINE"),
  inquiryId: text(2, 60).optional().or(z.literal("")),
});

export const askSchema = z.object({
  conversationId: text(2, 60).optional().or(z.literal("")),
  question: text(3, 1000),
});

export const knowledgeSchema = z.object({
  title: text(3, 200),
  category: text(2, 80),
  accessLevel: z.enum(["PUBLIC", "VERIFIED", "PARTNER", "INTERNAL"]).default("VERIFIED"),
  content: text(40, 20000),
  sourceRef: text(2, 200).optional().or(z.literal("")),
});

/** Reads a form into a plain object, so a schema can validate it. Files are handled apart. */
export function formObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      const existing = out[key];
      if (existing === undefined) out[key] = value;
      else if (Array.isArray(existing)) existing.push(value);
      else out[key] = [existing, value];
    }
  }
  return out;
}

/** First error message per field, for a compact form error summary. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
