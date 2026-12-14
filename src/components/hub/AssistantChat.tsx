"use client";
import { FormEvent, useRef, useState } from "react";

type Citation = { title: string; sourceRef: string | null };
type Message = { role: "user" | "assistant"; content: string; citations?: Citation[]; confidence?: number; escalated?: boolean };

export default function AssistantChat({ suggestions }: { suggestions: string[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  async function ask(text: string) {
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    setMessages((current) => [...current, { role: "user", content: text }]);
    setQuestion("");
    try {
      const res = await fetch("/api/partner/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, conversationId: conversationId ?? "" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "The assistant could not answer.");
      setConversationId(json.conversationId);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: json.answer, citations: json.citations, confidence: json.confidence, escalated: json.escalated },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant could not answer.");
    } finally {
      setSending(false);
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <div className="hubCard hubChat">
      <h2>Ask about capabilities, documents or onboarding</h2>
      <p className="hubSmall">Answers come only from approved KOKEN documents. If the answer is not in them, the assistant says so and offers a person.</p>

      <div className="hubChatLog" aria-live="polite">
        {messages.length === 0 && (
          <div className="hubSuggestions">
            {suggestions.map((item) => (
              <button key={item} type="button" className="hubChip" onClick={() => void ask(item)}>{item}</button>
            ))}
          </div>
        )}
        {messages.map((message, index) => (
          <div key={`${message.role}-${index}`} className={`hubBubble hubBubble-${message.role}`}>
            <p>{message.content}</p>
            {message.role === "assistant" && (
              <div className="hubCite">
                {message.citations && message.citations.length > 0 ? (
                  <ul>
                    {message.citations.map((citation) => (
                      <li key={citation.title}>{citation.title}{citation.sourceRef ? ` (${citation.sourceRef})` : ""}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No approved source covered this question.</p>
                )}
                {typeof message.confidence === "number" && <small>Confidence {Math.round(message.confidence * 100)}%</small>}
                {message.escalated && (
                  <p className="hubSmall">Escalation offered: <a href="/partner/portal/inquiries">ask an engineer</a>.</p>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="hubChatForm">
        <label className="hubField">
          <span className="srOnly">Your question</span>
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a technical or onboarding question" maxLength={1000} />
        </label>
        <button type="submit" className="submitButton" disabled={sending}>{sending ? "Thinking…" : "Ask"}</button>
      </form>
      {error && <p className="hubNotice hubNotice-bad" role="alert">{error}</p>}
      <p className="hubSmall">Every answer is logged with its sources for review. Do not put personal data in the chat.</p>
    </div>
  );
}
