# AI Customer Support Agent — LangGraph Demo

A production-patterned customer support agent for a fictional outdoor gear
store (Nordlicht Gear), built as a stateful LangGraph graph — not a prompt
wrapper. Includes a chat UI and a live "glass box" panel showing exactly
what the agent did on every turn: routing decision, retrieval hits with
similarity scores, tool calls with arguments and results, and escalation
decisions with reasons.

## The agent graph

```
            ┌────────┐
            │ router │  intent + sentiment classification
            └───┬────┘
     ┌──────────┼─────────────────┐
     ▼          ▼                 ▼
 rag_answer  tool_call     escalation_gate  ← angry / asked for human
     │          │                 │
     └────┬─────┘                 │
          ▼                       │
   escalation_gate ───────────────┤
          │                       ▼
          ▼               create_ticket + handoff
       respond
```

**Router** classifies each incoming message (question / order_action /
complaint / human_request) and detects sentiment. Angry customers and
explicit human requests skip straight to the escalation gate — no
"have you tried turning it off and on again" loop.

**RAG answerer** retrieves from a pgvector knowledge base (15 seeded
policy/FAQ articles) and answers *only* from retrieved context. If top
retrieval similarity is below threshold, it refuses to answer rather than
guess — the gate then escalates with the reason logged.

**Tool caller** handles order actions via real function-calling:
`lookup_order_status` (against seeded mock orders) and `create_ticket`.
If the customer hasn't provided an order number, it asks instead of
hallucinating a call. Swapping mock lookups for Shopify/Zendesk APIs
changes one file (`agent/tools.py`) — the graph is untouched.

**Escalation gate** is the design centerpiece: the agent knows when to
stop. It escalates on (a) explicit human request, (b) detected anger,
(c) retrieval confidence below threshold, (d) resolution attempts
exhausted. Every escalation creates a ticket with the reason recorded.

## Why these choices

- **Restraint as a feature.** Most chatbot demos show what the bot can
  answer. Support teams care more about what it *won't* attempt. The
  low-confidence refusal + escalation path is deliberately visible in
  the UI.
- **Full trace transparency.** Every turn's node path, retrieval scores,
  and tool I/O is persisted with the message and rendered in the glass
  box panel. This is what makes the demo credible to a technical
  evaluator — it's visibly a graph, not an API wrapper.
- **Local embeddings** (sentence-transformers, 384-dim MiniLM) — the
  demo needs one LLM API key and nothing else. Generation is swappable
  between OpenAI and DeepSeek via one env var.

## Running

```bash
cp backend/.env.example backend/.env   # add your DeepSeek or OpenAI key
docker compose up --build
```

- Chat + glass box: http://localhost:5173
- API docs: http://localhost:8000/docs

KB articles and mock orders are seeded automatically on first startup.
Try: "Where is my order NG-1042?" · "What's your return policy?" ·
"I want to talk to a human!"

## Structure

```
backend/app/
  agent/       graph.py (LangGraph nodes + assembly), tools.py
  api/         routes_chat.py, routes_admin.py
  core/        config.py, database.py
  models/      models.py (KB w/ pgvector, orders, tickets, sessions)
  schemas/     api.py
  seed/        seed_data.py (15 KB articles, 6 mock orders)
  services/    llm_client.py (swappable provider), embeddings.py
frontend/src/
  components/  GlassBox.tsx (trace renderer)
  pages/       App.tsx (chat + glass box + ticket list)
```
