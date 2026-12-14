"use client";
import { FormEvent, useState } from "react";

type Estimate = {
  productionDays: number;
  calendarDays: number;
  dailyCapacity: number;
  utilizationPct: number;
  earliestStart: string | null;
  earliestEnd: string | null;
  assumptions: string[];
};

export default function CapacityForm({ configured }: { configured: boolean }) {
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    setSending(true);
    setError(null);
    setEstimate(null);
    try {
      const res = await fetch("/api/partner/capacity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "The estimate could not run.");
      setEstimate(json.estimate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The estimate could not run.");
    } finally {
      setSending(false);
    }
  }

  if (!configured) {
    return (
      <div className="hubCard">
        <h2>Planner not configured</h2>
        <p>No active factory configuration is set. An administrator must enter real line, output and efficiency figures before an estimate can run. No number is invented here.</p>
      </div>
    );
  }

  return (
    <div className="hubGrid">
      <form className="hubCard hubForm" onSubmit={submit} aria-label="Capacity estimate">
        <h2>Request a preliminary estimate</h2>
        <label className="hubField"><span>Requested volume (sticks) <em aria-hidden="true">*</em></span><input name="volume" type="number" min={1} required placeholder="For example: 500000" /></label>
        <label className="hubField"><span>Earliest possible start</span><input name="startDate" type="date" /></label>
        <button type="submit" className="submitButton" disabled={sending}>{sending ? "Calculating…" : "Calculate"}</button>
        {error && <p className="hubNotice hubNotice-bad" role="alert">{error}</p>}
        <p className="hubSmall">The calculation uses the active factory configuration only. It does not reserve capacity and it is not a delivery date.</p>
      </form>

      <section className="hubCard" aria-live="polite">
        <h2>Preliminary result</h2>
        {!estimate && <p className="hubSmall">No estimate in this session.</p>}
        {estimate && (
          <>
            <p className="hubNotice hubNotice-warn">Preliminary. Operations must confirm before any date is offered.</p>
            <dl className="hubKeyValue">
              <div><dt>Production days</dt><dd>{estimate.productionDays}</dd></div>
              <div><dt>Calendar days, with maintenance and inspection</dt><dd>{estimate.calendarDays}</dd></div>
              <div><dt>Daily capacity at the configured efficiency</dt><dd>{estimate.dailyCapacity.toLocaleString("en-GB")} sticks</dd></div>
              <div><dt>Capacity use for this run</dt><dd>{estimate.utilizationPct}%</dd></div>
              {estimate.earliestStart && <div><dt>Earliest start</dt><dd>{estimate.earliestStart.slice(0, 10)}</dd></div>}
              {estimate.earliestEnd && <div><dt>Earliest end of production</dt><dd>{estimate.earliestEnd.slice(0, 10)}</dd></div>}
            </dl>
            <h3>Assumptions and limits</h3>
            <ul className="hubList">{estimate.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
          </>
        )}
      </section>
    </div>
  );
}
