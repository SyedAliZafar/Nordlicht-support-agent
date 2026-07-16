import { useState, useRef, useEffect, FormEvent } from "react";
import { sendMessage, listTickets, Message, TicketOut, TraceEntry } from "../api/client";
import { GlassBox } from "../components/GlassBox";

const SUGGESTED: { text: string; icon: string }[] = [
  { text: "Where is my order NG-1042?", icon: "📦" },
  { text: "What's your return policy?", icon: "↩️" },
  { text: "Do your hiking boots run narrow?", icon: "🥾" },
  { text: "This is ridiculous, I want to talk to a human!", icon: "🙋" },
];

type ChatMessage = Message & { ts: Date };

function LogoMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <span
      className={`${className} inline-flex items-center justify-center rounded-lg bg-pine text-white shrink-0`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="w-[60%] h-[60%]" aria-hidden>
        <path
          d="M3 18L9 7l3.5 6L15 9l6 9H3z"
          fill="currentColor"
          fillOpacity="0.9"
        />
        <circle cx="17" cy="5.5" r="1.8" fill="currentColor" fillOpacity="0.55" />
      </svg>
    </span>
  );
}

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function TypingIndicator() {
  return (
    <div className="flex justify-start animate-fade-up">
      <LogoMark className="w-7 h-7 mr-2.5 mt-1" />
      <div className="bg-surface border border-gray-200/80 shadow-card rounded-2xl rounded-bl-md px-4 py-3.5">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-moss animate-bounce-dot"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastTrace, setLastTrace] = useState<TraceEntry[] | null>(null);
  const [tickets, setTickets] = useState<TicketOut[]>([]);
  const [escalated, setEscalated] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const refreshTickets = async () => {
    try {
      setTickets(await listTickets());
    } catch {
      /* admin list is non-critical */
    }
  };

  useEffect(() => {
    refreshTickets();
  }, []);

  const submit = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setMessages((prev) => [...prev, { role: "user", content: text, ts: new Date() }]);
    setInput("");
    try {
      const res = await sendMessage(text, sessionId);
      setSessionId(res.session_id);
      setLastTrace(res.trace);
      setEscalated(res.escalated);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.response, trace: res.trace, ts: new Date() },
      ]);
      if (res.escalated) refreshTickets();
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Something went wrong reaching the agent. Is the backend running?",
          ts: new Date(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(input);
  };

  return (
    <div className="h-screen flex flex-col">
      <header className="h-14 shrink-0 bg-surface border-b border-gray-200 shadow-sm px-5 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-semibold text-[15px] tracking-tight text-ink">Nordlicht Gear</h1>
            <span className="text-xs text-gray-400 font-medium">Support Console</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {escalated && (
            <span className="animate-fade-up text-xs font-medium text-ember bg-ember/10 border border-ember/20 px-3 py-1 rounded-full">
              Escalated to human
            </span>
          )}
          <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 bg-canvas border border-gray-200 px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-ok animate-pulse-dot" />
            Agent online
          </span>
        </div>
      </header>

      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_440px]">
        {/* Chat */}
        <section className="flex flex-col min-h-0 bg-canvas">
          <div className="flex-1 overflow-y-auto scroll-light px-6 py-6">
            <div className="max-w-2xl mx-auto space-y-5">
              {messages.length === 0 && (
                <div className="text-center pt-20 animate-fade-up">
                  <LogoMark className="w-12 h-12 mx-auto mb-5" />
                  <h2 className="text-xl font-semibold tracking-tight text-ink mb-1.5">
                    How can we help?
                  </h2>
                  <p className="text-sm text-gray-500 mb-8">
                    Ask about orders, returns, sizing — or anything else.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-lg mx-auto">
                    {SUGGESTED.map((s) => (
                      <button
                        key={s.text}
                        onClick={() => submit(s.text)}
                        className="group flex items-center gap-2.5 text-left text-[13px] text-gray-600 bg-surface border border-gray-200/80 rounded-xl px-4 py-3 shadow-card hover:border-moss/40 hover:text-ink hover:-translate-y-0.5 transition-all duration-150"
                      >
                        <span className="text-base" aria-hidden>
                          {s.icon}
                        </span>
                        {s.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex animate-fade-up ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.role === "assistant" && <LogoMark className="w-7 h-7 mr-2.5 mt-1" />}
                  <div className={`max-w-[75%] ${m.role === "user" ? "text-right" : ""}`}>
                    <div
                      className={`inline-block text-left px-4 py-2.5 text-sm leading-relaxed ${
                        m.role === "user"
                          ? "bg-pine-700 text-white rounded-2xl rounded-br-md"
                          : "bg-surface border border-gray-200/80 shadow-card rounded-2xl rounded-bl-md text-ink"
                      }`}
                    >
                      {m.content}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1 px-1">{formatTime(m.ts)}</p>
                  </div>
                </div>
              ))}
              {busy && <TypingIndicator />}
              <div ref={bottomRef} />
            </div>
          </div>
          <div className="shrink-0 px-6 pb-5 pt-1">
            <form
              onSubmit={onSubmit}
              className="max-w-2xl mx-auto flex items-center gap-2 bg-surface border border-gray-200/80 rounded-2xl shadow-overlay px-2 py-1.5 focus-within:border-moss/50 transition-colors"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about an order, returns, sizing…"
                className="flex-1 text-sm px-3 py-2 bg-transparent focus:outline-none placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-xl bg-pine text-white hover:bg-pine-600 transition-colors disabled:opacity-40 disabled:hover:bg-pine"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden>
                  <path
                    d="M4 12L20 4l-4 8 4 8-16-8z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </form>
          </div>
        </section>

        {/* Agent trace console */}
        <aside className="hidden lg:flex flex-col min-h-0 bg-ink text-gray-300 border-l border-ink-border">
          <div className="shrink-0 px-5 py-4 border-b border-ink-border">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-medium tracking-[0.18em] text-sage">
                AGENT TRACE
              </h2>
              {lastTrace && (
                <span className="font-mono text-[10px] text-gray-500">
                  {lastTrace.length} node{lastTrace.length === 1 ? "" : "s"} · last turn
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 mt-1">
              router · retrieval · tools · escalation — live, fully traced
            </p>
          </div>
          <div className="flex-1 overflow-y-auto scroll-dark p-5">
            <GlassBox trace={lastTrace} />
          </div>
          <div className="shrink-0 border-t border-ink-border px-5 py-4 max-h-52 overflow-y-auto scroll-dark">
            <div className="flex items-center gap-2 mb-2.5">
              <h3 className="font-mono text-[11px] font-medium tracking-[0.18em] text-sage">
                TICKETS
              </h3>
              <span className="font-mono text-[10px] text-gray-400 bg-ink-600 px-1.5 py-0.5 rounded">
                {tickets.length}
              </span>
            </div>
            {tickets.length === 0 ? (
              <p className="text-[11px] text-gray-500">
                None yet — the agent escalates only when it should.
              </p>
            ) : (
              <ul className="space-y-2">
                {tickets.map((t) => (
                  <li
                    key={t.id}
                    className="bg-ink-700 border border-ink-border rounded-lg px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          t.priority === "high" || t.priority === "urgent"
                            ? "bg-ember/15 text-ember"
                            : "bg-ink-600 text-gray-400"
                        }`}
                      >
                        {t.priority}
                      </span>
                      <span className="text-[11px] text-gray-300 truncate">{t.subject}</span>
                    </div>
                    <p className="text-[10px] text-gray-500 pl-0.5">{t.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
