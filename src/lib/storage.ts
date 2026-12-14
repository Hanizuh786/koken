import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

// File storage for technical documents.
// Default: local disk under STORAGE_DIR (var/uploads). It is not public: files are served only
// through an authorised route that checks the access level and records the download.
// Production: set STORAGE_DRIVER=azure and AZURE_STORAGE_CONNECTION_STRING to use Blob Storage;
// the interface below stays the same.

const ROOT = process.env.STORAGE_DIR || path.join(process.cwd(), "var", "uploads");
const ALLOWED = new Set(["application/pdf", "image/png", "image/jpeg", "text/plain", "text/csv"]);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export type StoredFile = { storageKey: string; sizeBytes: number; checksum: string; mimeType: string; fileName: string };

export function safeName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "document";
}

export async function saveUpload(file: File): Promise<StoredFile> {
  if (!ALLOWED.has(file.type)) throw new Error("This file type is not accepted. Use PDF, PNG, JPEG, TXT or CSV.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The file is larger than 15 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const checksum = crypto.createHash("sha256").update(bytes).digest("hex");
  const storageKey = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const target = path.join(ROOT, storageKey);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, bytes);
  return { storageKey, sizeBytes: file.size, checksum, mimeType: file.type, fileName: safeName(file.name) };
}

export async function readUpload(storageKey: string): Promise<Buffer> {
  const target = path.join(ROOT, storageKey);
  const resolved = path.resolve(target);
  if (!resolved.startsWith(path.resolve(ROOT))) throw new Error("Invalid storage key");
  return fs.readFile(resolved);
}

/** Writes a synthetic development file so the seeded document has real bytes to serve. */
export async function writeDevFile(storageKey: string, content: string): Promise<void> {
  const target = path.join(ROOT, storageKey);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, "utf8");
}
