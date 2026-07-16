import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const NODE_META = {
    router: { label: "Router", dot: "bg-sage" },
    rag_answer: { label: "Knowledge Base", dot: "bg-ok" },
    tool_call: { label: "Tool Call", dot: "bg-amber" },
    escalation_gate: { label: "Escalation Gate", dot: "bg-ember" },
};
function ConfidenceBar({ value }) {
    const pct = Math.max(0, Math.min(100, value * 100));
    return (_jsx("div", { className: "flex-1 h-1 rounded-full bg-ink-600 overflow-hidden", children: _jsx("div", { className: `h-full rounded-full ${pct < 50 ? "bg-ember" : "bg-sage"}`, style: { width: `${pct}%` } }) }));
}
function TraceDetail({ entry }) {
    if (entry.node === "router") {
        return (_jsxs("div", { className: "flex gap-4 text-[11px]", children: [_jsxs("p", { className: "text-gray-500", children: ["intent ", _jsx("span", { className: "font-mono text-gray-300 ml-1", children: String(entry.intent) })] }), _jsxs("p", { className: "text-gray-500", children: ["sentiment ", _jsx("span", { className: "font-mono text-gray-300 ml-1", children: String(entry.sentiment) })] })] }));
    }
    if (entry.node === "rag_answer") {
        const hits = entry.hits ?? [];
        const confidence = entry.confidence;
        return (_jsxs("div", { className: "space-y-2", children: [hits.map((h) => (_jsxs("div", { className: "text-[11px]", children: [_jsxs("div", { className: "flex items-center justify-between mb-1", children: [_jsx("span", { className: "text-gray-400 truncate", children: h.title }), _jsxs("span", { className: "font-mono text-gray-500 ml-2", children: [(h.similarity * 100).toFixed(0), "%"] })] }), _jsx(ConfidenceBar, { value: h.similarity })] }, h.title))), _jsxs("p", { className: `text-[11px] pt-1 ${confidence < 0.5 ? "text-ember" : "text-gray-500"}`, children: ["confidence", " ", _jsxs("span", { className: "font-mono", children: [(confidence * 100).toFixed(0), "%"] }), confidence < 0.5 && " — below threshold"] })] }));
    }
    if (entry.node === "tool_call") {
        if (entry.decision === "no_tool") {
            return (_jsx("p", { className: "text-[11px] text-gray-400", children: "No tool called \u2014 asked customer for missing info" }));
        }
        return (_jsxs("div", { className: "text-[11px] space-y-1.5", children: [_jsxs("p", { children: [_jsx("span", { className: "font-mono text-amber bg-ink-800 px-1.5 py-0.5 rounded", children: String(entry.tool) }), _jsx("span", { className: "font-mono text-gray-500 ml-1.5", children: JSON.stringify(entry.args) })] }), _jsx("pre", { className: "font-mono text-[10px] leading-relaxed text-gray-400 bg-ink-800 border border-ink-border p-2 rounded-md overflow-x-auto max-h-28 scroll-dark", children: JSON.stringify(entry.result, null, 1) })] }));
    }
    if (entry.node === "escalation_gate") {
        return entry.decision === "escalate" ? (_jsxs("p", { className: "text-[11px] text-gray-400", children: [_jsx("span", { className: "text-ember font-medium", children: "\u26A0 Escalated" }), " \u2014 ", String(entry.reason)] })) : (_jsx("p", { className: "text-[11px]", children: _jsx("span", { className: "text-ok font-medium", children: "\u2713 Resolved by agent" }) }));
    }
    return (_jsx("pre", { className: "font-mono text-[10px] text-gray-400 overflow-x-auto scroll-dark", children: JSON.stringify(entry, null, 1) }));
}
export function GlassBox({ trace }) {
    if (!trace || trace.length === 0) {
        return (_jsxs("div", { className: "text-center py-16", children: [_jsxs("svg", { viewBox: "0 0 24 24", fill: "none", className: "w-8 h-8 mx-auto mb-3 text-ink-600", "aria-hidden": true, children: [_jsx("circle", { cx: "6", cy: "6", r: "2.2", stroke: "currentColor", strokeWidth: "1.5" }), _jsx("circle", { cx: "18", cy: "6", r: "2.2", stroke: "currentColor", strokeWidth: "1.5" }), _jsx("circle", { cx: "12", cy: "18", r: "2.2", stroke: "currentColor", strokeWidth: "1.5" }), _jsx("path", { d: "M7.5 7.5L10.5 16M16.5 7.5L13.5 16", stroke: "currentColor", strokeWidth: "1.5" })] }), _jsx("p", { className: "text-xs text-gray-500 max-w-[220px] mx-auto leading-relaxed", children: "Send a message \u2014 the agent's reasoning will appear here as it runs." })] }));
    }
    return (_jsx("div", { className: "space-y-2.5", children: trace.map((entry, i) => {
            const meta = NODE_META[entry.node] ?? { label: entry.node, dot: "bg-gray-500" };
            return (_jsxs("div", { className: "relative animate-trace-in", style: { animationDelay: `${i * 90}ms` }, children: [i < trace.length - 1 && (_jsx("div", { className: "absolute left-[17px] top-full h-2.5 w-px bg-ink-border z-0" })), _jsxs("div", { className: "relative bg-ink-700 border border-ink-border rounded-lg px-3.5 py-3", children: [_jsxs("div", { className: "flex items-center gap-2 mb-2", children: [_jsx("span", { className: `w-2 h-2 rounded-full ${meta.dot}` }), _jsx("span", { className: "text-xs font-medium text-gray-200", children: meta.label }), _jsx("span", { className: "font-mono text-[10px] text-gray-500 ml-auto", children: entry.node })] }), _jsx(TraceDetail, { entry: entry })] })] }, i));
        }) }));
}
