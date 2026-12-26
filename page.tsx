"use client";

import { useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";

const SCENARIOS = [
  "I'd like Colour & Blow-Dry with Giulia on 2026-12-29. Last colour was in June. I'm Anna Verdi (+393334445566).",
  "Move booking bk_101 to 2027-01-02 at 09:30.",
  "I need bridal hair and makeup for 4 bridesmaids in May. I'm Sofia Conti (+393339998877).",
  "What are your hours, prices, and cancellation policy?",
];

export default function SalonAgentPage() {
  const [input, setInput] = useState("");
  const [state, setState] = useState<{
    bookings: Array<{
      id: string;
      clientName: string;
      stylist: string;
      serviceName: string;
      date: string;
      startTime: string;
      endTime: string;
      status: string;
    }>;
    whatsappOutbox: Array<{ id: string; to: string; kind: string; body: string }>;
    callbacks: Array<{ id: string; clientName: string; category: string; notes: string }>;
  }>({ bookings: [], whatsappOutbox: [], callbacks: [] });

  const { messages, sendMessage, status } = useChat();
  const busy = status === "submitted" || status === "streaming";

  const refreshSnapshot = async () => {
    const res = await fetch("/api/chat", { cache: "no-store" });
    if (res.ok) setState(await res.json());
  };

  useEffect(() => {
    refreshSnapshot();
  }, [messages.length, status]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    await sendMessage({ text });
  };

  return (
    <main className="min-h-screen bg-[#020617] text-slate-100 p-6 grid lg:grid-cols-3 gap-6">
      <section className="lg:col-span-2 flex flex-col gap-4 border border-slate-800 bg-[#040B1A] p-5">
        <header className="border-b border-slate-800 pb-3">
          <p className="text-xs uppercase tracking-widest text-blue-400">
            westyle.ai · LangChain · OpenAI · Vercel AI SDK
          </p>
          <h1 className="text-xl font-semibold">Salon Booking & Reception Agent</h1>
        </header>

        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => sendMessage({ text: s })}
              className="text-xs text-left border border-slate-700 hover:border-blue-400 px-3 py-2 bg-slate-950"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-[340px] flex flex-col gap-3 overflow-y-auto">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-3 text-sm border ${
                m.role === "user"
                  ? "border-blue-500/60 bg-blue-950/30 ml-10"
                  : "border-slate-800 bg-slate-950 mr-10"
              }`}
            >
              <div className="text-[10px] uppercase text-slate-400 mb-1">{m.role}</div>
              {m.parts?.map((p, i) =>
                p.type === "text" ? (
                  <p key={i} className="whitespace-pre-wrap">
                    {p.text}
                  </p>
                ) : null
              )}
            </div>
          ))}
        </div>

        <form onSubmit={onSubmit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about slots, stylists, reschedules, bridal callbacks..."
            className="flex-1 bg-slate-950 border border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
          />
          <button
            type="submit"
            disabled={busy}
            className="bg-blue-500 text-slate-950 font-medium px-4 py-2 text-sm disabled:opacity-40"
          >
            {busy ? "Working..." : "Send"}
          </button>
        </form>
      </section>

      <aside className="flex flex-col gap-4">
        <div className="border border-slate-800 bg-[#040B1A] p-4">
          <h2 className="text-xs uppercase tracking-widest text-slate-400 mb-2">
            Stylist Schedule
          </h2>
          <ul className="space-y-2 text-xs">
            {state.bookings.map((b) => (
              <li key={b.id} className="border border-slate-800 p-2">
                <div className="font-medium">
                  {b.id} · {b.stylist} ({b.status})
                </div>
                <div className="text-slate-400">
                  {b.date} {b.startTime}–{b.endTime} · {b.serviceName} · {b.clientName}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-slate-800 bg-[#040B1A] p-4">
          <h2 className="text-xs uppercase tracking-widest text-slate-400 mb-2">
            WhatsApp Outbox
          </h2>
          <ul className="space-y-2 text-xs">
            {state.whatsappOutbox.map((w) => (
              <li key={w.id} className="border border-slate-800 p-2">
                <div className="text-blue-400">
                  {w.kind} → {w.to}
                </div>
                <div className="text-slate-300">{w.body}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-slate-800 bg-[#040B1A] p-4">
          <h2 className="text-xs uppercase tracking-widest text-slate-400 mb-2">
            Owner Callbacks
          </h2>
          <ul className="space-y-2 text-xs">
            {state.callbacks.map((c) => (
              <li key={c.id} className="border border-slate-800 p-2">
                <div className="font-medium">
                  {c.clientName} · {c.category}
                </div>
                <div className="text-slate-400">{c.notes}</div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </main>
  );
}
