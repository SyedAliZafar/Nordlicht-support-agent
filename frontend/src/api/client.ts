export interface TraceEntry {
  node: string;
  [key: string]: unknown;
}

export interface ChatResponse {
  session_id: string;
  response: string;
  escalated: boolean;
  escalation_reason: string | null;
  trace: TraceEntry[];
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  trace?: TraceEntry[];
}

export interface TicketOut {
  id: string;
  session_id: string;
  subject: string;
  priority: string;
  reason: string;
  created_at: string;
}

const BASE = "/api";

export async function sendMessage(
  message: string,
  sessionId: string | null,
  customerEmail?: string
): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, session_id: sessionId, customer_email: customerEmail }),
  });
  if (!res.ok) throw new Error(`Chat failed: ${res.statusText}`);
  return res.json();
}

export async function listTickets(): Promise<TicketOut[]> {
  const res = await fetch(`${BASE}/admin/tickets`);
  if (!res.ok) throw new Error("Failed to load tickets");
  return res.json();
}
