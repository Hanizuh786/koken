"use client";
import { FormEvent, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { company } from "@/lib/site";

const whatsappLink = (text: string) => `https://wa.me/${company.quoteWhatsApp[0].number}?text=${encodeURIComponent(text)}`;

// Short lead form for guide pages: three fields, so a reader can ask without opening the full quote form.
export default function QuickQuestion({
  topic,
  placeholder = "For example: what is the minimum order quantity, and how do samples work?",
}: {
  topic: string;
  placeholder?: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [question, setQuestion] = useState("");
  const [name, setName] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v).trim()]));
    if (data.website) return; // honeypot: bots fill the hidden field
    setState("sending");
    const params = new URLSearchParams(window.location.search);
    const leadSource = {
      page: window.location.pathname,
      referrer: document.referrer ? document.referrer.replace(/^https?:\/\//, "").split("/")[0] : "direct",
      utmSource: params.get("utm_source") || "",
      utmMedium: params.get("utm_medium") || "",
      utmCampaign: params.get("utm_campaign") || "",
    };
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, formType: "question", topic, leadSource }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Send failed");
      trackEvent("generate_lead", { form: "question", topic, page: window.location.pathname });
      setQuestion(String(data.message || ""));
      setName(String(data.fullName || ""));
      setState("sent");
      form.reset();
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="quickAsk" role="status">
        <h2>Question sent. Thank you.</h2>
        <p>Our team replies within one business day. Need a faster answer? Send the same question on WhatsApp.</p>
        <a className="linkButton primary" href={whatsappLink(`Hello KOKEN team, my name is ${name}. I read your guide and have a question: ${question}`)} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>
      </div>
    );
  }

  return (
    <div className="quickAsk">
      <h2>Ask the KOKEN team a question</h2>
      <p>One question is enough. Our sales and technical team replies within one business day. No account needed.</p>
      <form className="quickAskForm" onSubmit={submit} aria-label="Ask a question">
        <input name="website" className="hideField" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <label>Your name<input name="fullName" autoComplete="name" required /></label>
        <label>Email<input type="email" name="email" autoComplete="email" required /></label>
        <label className="quickAskWide">Your question<textarea name="message" rows={3} required placeholder={placeholder} /></label>
        <label className="consent quickAskWide"><input type="checkbox" name="consent" value="accepted" required />I confirm this is a lawful adult-market B2B enquiry.</label>
        <button type="submit" className="submitButton quickAskWide" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send my question"}</button>
        {state === "error" && <p className="quickAskError quickAskWide" role="alert">Could not send. Email <a href={`mailto:${company.email}`}>{company.email}</a> or use <a href={whatsappLink("Hello KOKEN team, I have a question about your products.")} target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>}
      </form>
    </div>
  );
}
