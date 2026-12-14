import Link from "next/link";

// Small, local component set for the partner hub. Plain HTML + the site's own styles,
// so the hub matches kokenstick.com and adds no UI dependency.

export function Card({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="hubCard">
      {(title || action) && (
        <header className="hubCardHead">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad" | "info"; children: React.ReactNode }) {
  return <span className={`hubBadge hubBadge-${tone}`}>{children}</span>;
}

const GOOD = ["VERIFIED", "APPROVED", "DONE", "COMPATIBLE", "ANSWERED", "CONFIRMED"];
const WARN = ["PENDING", "UNDER_REVIEW", "IN_REVIEW", "SUBMITTED", "REVIEW_REQUIRED", "INSUFFICIENT_EVIDENCE", "IN_PROGRESS", "REQUESTED", "ASSIGNED"];
const BAD = ["REJECTED", "SUSPENDED", "INCOMPATIBLE", "CLOSED", "DECLINED"];

export function Status({ value, label }: { value: string; label?: string }) {
  const tone = GOOD.includes(value) ? "good" : WARN.includes(value) ? "warn" : BAD.includes(value) ? "bad" : "neutral";
  return <Badge tone={tone}>{label ?? value.replaceAll("_", " ").toLowerCase()}</Badge>;
}

export function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
  defaultValue,
  hint,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string | number;
  hint?: string;
  autoComplete?: string;
}) {
  return (
    <label className="hubField">
      <span>{label}{required && <em aria-hidden="true"> *</em>}</span>
      <input name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} autoComplete={autoComplete} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Area({ label, name, required, placeholder, defaultValue, rows = 4 }: { label: string; name: string; required?: boolean; placeholder?: string; defaultValue?: string; rows?: number }) {
  return (
    <label className="hubField">
      <span>{label}{required && <em aria-hidden="true"> *</em>}</span>
      <textarea name={name} rows={rows} required={required} placeholder={placeholder} defaultValue={defaultValue} />
    </label>
  );
}

export function Select({ label, name, options, defaultValue, required }: { label: string; name: string; options: { value: string; label: string }[]; defaultValue?: string; required?: boolean }) {
  return (
    <label className="hubField">
      <span>{label}{required && <em aria-hidden="true"> *</em>}</span>
      <select name={name} defaultValue={defaultValue} required={required}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "good" | "warn" | "bad"; children: React.ReactNode }) {
  return <p className={`hubNotice hubNotice-${tone}`} role={tone === "bad" ? "alert" : "status"}>{children}</p>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="hubEmpty">{children}</p>;
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="hubBack">← {children}</Link>;
}

export function KeyValue({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="hubKeyValue">
      {rows.map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const submitted = (url: string | undefined) => url ?? "";
