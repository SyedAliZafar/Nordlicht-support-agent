const BASE = "/api";
export async function sendMessage(message, sessionId, customerEmail) {
    const res = await fetch(`${BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, session_id: sessionId, customer_email: customerEmail }),
    });
    if (!res.ok)
        throw new Error(`Chat failed: ${res.statusText}`);
    return res.json();
}
export async function listTickets() {
    const res = await fetch(`${BASE}/admin/tickets`);
    if (!res.ok)
        throw new Error("Failed to load tickets");
    return res.json();
}
