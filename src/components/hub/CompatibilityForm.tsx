"use client";
import { FormEvent, useState } from "react";

type Result = {
  result: string;
  label: string;
  reasons: string[];
  evidence: string[];
  validatedAt: string | null;
  limitations: string | null;
};

const TONE: Record<string, string> = {
  COMPATIBLE: "good",
  INCOMPATIBLE: "bad",
  INSUFFICIENT_EVIDENCE: "warn",
  REVIEW_REQUIRED: "warn",
};

export default function CompatibilityForm() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/partner/compatibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "The check could not run.");
      setResult(json.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The check could not run.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="hubGrid">
      <form className="hubForm hubCard" onSubmit={submit} aria-label="Compatibility check">
        <h2>Run a check</h2>
        <p className="hubSmall">Only device models with an engineering-approved record can receive a compatible or incompatible answer.</p>
        <label className="hubField"><span>Device manufacturer <em aria-hidden="true">*</em></span><input name="manufacturer" required placeholder="For example: DEMO Vapor Devices" /></label>
        <label className="hubField"><span>Device model <em aria-hidden="true">*</em></span><input name="model" required placeholder="For example: X1" /></label>
        <label className="hubField"><span>Heating technology</span><input name="heatingTechnology" placeholder="Resistive blade, induction, laser…" /></label>
        <div className="hubInline">
          <label className="hubField"><span>Stick length (mm)</span><input name="stickLengthMm" type="number" step="0.1" min={10} max={120} /></label>
          <label className="hubField"><span>Diameter (mm)</span><input name="diameterMm" type="number" step="0.1" min={3} max={20} /></label>
        </div>
        <label className="hubField"><span>Notes for engineering</span><textarea name="notes" rows={3} placeholder="Test conditions, batch reference, anything the team should know" /></label>
        <button type="submit" className="submitButton" disabled={sending}>{sending ? "Checking…" : "Run compatibility check"}</button>
        {error && <p className="hubNotice hubNotice-bad" role="alert">{error}</p>}
      </form>

      <section className="hubCard" aria-live="polite">
        <h2>Result</h2>
        {!result && <p className="hubSmall">No check run in this session. Results are based on approved records only.</p>}
        {result && (
          <div>
            <p className={`hubVerdict hubVerdict-${result.result}`}>{result.label}</p>
            <ul className="hubList">
              {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
            {result.evidence.length > 0 && (
              <p className="hubSmall"><strong>Evidence:</strong> {result.evidence.join("; ")}</p>
            )}
            {result.validatedAt && <p className="hubSmall"><strong>Validated:</strong> {result.validatedAt.slice(0, 10)}</p>}
            {result.limitations && <p className="hubSmall"><strong>Known limitations:</strong> {result.limitations}</p>}
            {result.result !== "COMPATIBLE" && (
              <p className="hubSmall">Need a decision? <a href="/partner/portal/inquiries">Ask an engineer</a> and include the device documentation.</p>
            )}
          </div>
        )}
        <p className="hubSmall">
          The checker never infers compatibility from similar dimensions. A dimension outside the validated tolerance sends the
          case to engineering review.
        </p>
      </section>
    </div>
  );
}
