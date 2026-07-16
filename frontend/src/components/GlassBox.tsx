import { TraceEntry } from "../api/client";

interface Props {
  trace: TraceEntry[] | null;
}

const NODE_META: Record<string, { label: string; dot: string }> = {
  router: { label: "Router", dot: "bg-sage" },
  rag_answer: { label: "Knowledge Base", dot: "bg-ok" },
  tool_call: { label: "Tool Call", dot: "bg-amber" },
  escalation_gate: { label: "Escalation Gate", dot: "bg-ember" },
};

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div className="flex-1 h-1 rounded-full bg-ink-600 overflow-hidden">
      <div
        className={`h-full rounded-full ${pct < 50 ? "bg-ember" : "bg-sage"}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function TraceDetail({ entry }: { entry: TraceEntry }) {
  if (entry.node === "router") {
    return (
      <div className="flex gap-4 text-[11px]">
        <p className="text-gray-500">
          intent <span className="font-mono text-gray-300 ml-1">{String(entry.intent)}</span>
        </p>
        <p className="text-gray-500">
          sentiment <span className="font-mono text-gray-300 ml-1">{String(entry.sentiment)}</span>
        </p>
      </div>
    );
  }
  if (entry.node === "rag_answer") {
    const hits = (entry.hits as { title: string; similarity: number }[]) ?? [];
    const confidence = entry.confidence as number;
    return (
      <div className="space-y-2">
        {hits.map((h) => (
          <div key={h.title} className="text-[11px]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-gray-400 truncate">{h.title}</span>
              <span className="font-mono text-gray-500 ml-2">
                {(h.similarity * 100).toFixed(0)}%
              </span>
            </div>
            <ConfidenceBar value={h.similarity} />
          </div>
        ))}
        <p
          className={`text-[11px] pt-1 ${confidence < 0.5 ? "text-ember" : "text-gray-500"}`}
        >
          confidence{" "}
          <span className="font-mono">{(confidence * 100).toFixed(0)}%</span>
          {confidence < 0.5 && " — below threshold"}
        </p>
      </div>
    );
  }
  if (entry.node === "tool_call") {
    if (entry.decision === "no_tool") {
      return (
        <p className="text-[11px] text-gray-400">
          No tool called — asked customer for missing info
        </p>
      );
    }
    return (
      <div className="text-[11px] space-y-1.5">
        <p>
          <span className="font-mono text-amber bg-ink-800 px-1.5 py-0.5 rounded">
            {String(entry.tool)}
          </span>
          <span className="font-mono text-gray-500 ml-1.5">{JSON.stringify(entry.args)}</span>
        </p>
        <pre className="font-mono text-[10px] leading-relaxed text-gray-400 bg-ink-800 border border-ink-border p-2 rounded-md overflow-x-auto max-h-28 scroll-dark">
          {JSON.stringify(entry.result, null, 1)}
        </pre>
      </div>
    );
  }
  if (entry.node === "escalation_gate") {
    return entry.decision === "escalate" ? (
      <p className="text-[11px] text-gray-400">
        <span className="text-ember font-medium">⚠ Escalated</span> — {String(entry.reason)}
      </p>
    ) : (
      <p className="text-[11px]">
        <span className="text-ok font-medium">✓ Resolved by agent</span>
      </p>
    );
  }
  return (
    <pre className="font-mono text-[10px] text-gray-400 overflow-x-auto scroll-dark">
      {JSON.stringify(entry, null, 1)}
    </pre>
  );
}

export function GlassBox({ trace }: Props) {
  if (!trace || trace.length === 0) {
    return (
      <div className="text-center py-16">
        <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8 mx-auto mb-3 text-ink-600" aria-hidden>
          <circle cx="6" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="18" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12" cy="18" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.5 7.5L10.5 16M16.5 7.5L13.5 16" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <p className="text-xs text-gray-500 max-w-[220px] mx-auto leading-relaxed">
          Send a message — the agent's reasoning will appear here as it runs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {trace.map((entry, i) => {
        const meta = NODE_META[entry.node] ?? { label: entry.node, dot: "bg-gray-500" };
        return (
          <div
            key={i}
            className="relative animate-trace-in"
            style={{ animationDelay: `${i * 90}ms` }}
          >
            {i < trace.length - 1 && (
              <div className="absolute left-[17px] top-full h-2.5 w-px bg-ink-border z-0" />
            )}
            <div className="relative bg-ink-700 border border-ink-border rounded-lg px-3.5 py-3">
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                <span className="text-xs font-medium text-gray-200">{meta.label}</span>
                <span className="font-mono text-[10px] text-gray-500 ml-auto">{entry.node}</span>
              </div>
              <TraceDetail entry={entry} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
