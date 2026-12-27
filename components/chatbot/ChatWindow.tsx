"use client";

import { useEffect, useRef, useState } from "react";
import { CHAT_SUGGESTIONS, api } from "@/lib/shared/utils";

type Message = { role: "user" | "bot"; text: string };

const GREETING = 'Hi 👋 I\'m your expense assistant.\nSay "lunch 25" to record, "100 USD to MYR" for exchange rates, or ask "how much did I spend this month". Send "help" for everything I can do.';
const SUGGESTIONS = [...CHAT_SUGGESTIONS, "help"];

export default function ChatWindow() {
  const [messages, setMessages] = useState<Message[]>([{ role: "bot", text: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState(SUGGESTIONS);
  const list = useRef<HTMLDivElement>(null);

  // Scroll to the newest message
  function toBottom() {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }
  useEffect(toBottom, [messages, busy]);

  // Scroll again when phone keyboard opens or closes
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    viewport.addEventListener("resize", toBottom);
    return () => viewport.removeEventListener("resize", toBottom);
  }, []);

  async function send(msg: string) {
    msg = msg.trim();
    if (!msg || busy) return;
    setInput("");
    setSuggestions([]);
    setMessages((m) => [...m, { role: "user", text: msg }]);
    setBusy(true);
    try {
      const data = await api("/api/chat", "POST", { message: msg });
      setMessages((m) => [...m, { role: "bot", text: data.reply }]);
      setSuggestions(data.suggestions || []);
    } catch (e: any) {
      setMessages((m) => [...m, { role: "bot", text: e.message }]);
    }
    setBusy(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop page reload
    send(input);
  }

  return (
    <div className="flex h-[calc(100dvh-10rem)] flex-col">
      <div ref={list} className="flex-1 space-y-3 overflow-y-auto scroll-smooth pb-4">
        {messages.map((m, i) => (
          <div key={i} className={"bubble " + (m.role === "user" ? "ml-auto bg-slate-800 text-white" : "bg-slate-100 text-slate-700")}>
            {m.text}
          </div>
        ))}
        {busy && <p className="muted">Working on it…</p>}
      </div>

      {suggestions.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} className="chip">{s}</button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="flex gap-2 pt-1">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. taxi 12.5 2026-11-20 / lunch 10 USD" maxLength={200} className="min-w-0 flex-1" />
        <button disabled={busy || !input.trim()} className="btn">Send</button>
      </form>
    </div>
  );
}
