# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A demo AI customer support agent for a fictional outdoor gear store (Nordlicht Gear), built as a stateful LangGraph graph rather than a single prompt. It includes a chat UI with a live "glass box" panel that shows the agent's routing decision, retrieval hits, tool calls, and escalation reasoning for every turn.

## Commands

Run everything via Docker Compose (Postgres+pgvector, Redis, FastAPI backend, Vite/React frontend):

```bash
cp backend/.env.example backend/.env   # add DEEPSEEK_API_KEY or OPENAI_API_KEY
docker compose up --build
```

- Chat + glass box UI: http://localhost:5173
- API docs (FastAPI/Swagger): http://localhost:8000/docs
- Postgres exposed on host port 5434, Redis on 6380 (mapped to avoid clashing with local instances)

KB articles and mock orders are seeded automatically on backend startup (`app/seed/seed_data.py`, via the FastAPI `startup` event in `app/main.py`) — no separate migration/seed step.

Frontend only, outside Docker:
```bash
cd frontend
npm install
npm run dev       # vite dev server
npm run build      # tsc && vite build
```

Backend only, outside Docker: standard `pip install -r backend/requirements.txt`, then `uvicorn app.main:app --reload` from `backend/`, with `DATABASE_URL`/`REDIS_URL` pointed at reachable Postgres+pgvector and Redis instances.

There are no test files or lint configs in this repo currently.

## Architecture

### The agent graph (`backend/app/agent/graph.py`)

This is the core of the system — everything else (routes, models, seed data) exists to support it. It's a LangGraph `StateGraph` over `AgentState`, with nodes as plain functions:

```
router → (rag_answer | tool_call | escalation_gate) → escalation_gate → END
```

- **`router_node`** — LLM call classifies `intent` (question / order_action / complaint / human_request) and `sentiment` (neutral / frustrated / angry). `route_after_router` sends angry customers and explicit human requests straight to `escalation_gate`, `order_action` to `tool_call`, everything else to `rag_answer`.
- **`rag_answer_node`** — retrieves from the pgvector KB via `tools.retrieve_kb`, answers only from retrieved context. If `retrieval_confidence` (max similarity) is below `settings.retrieval_confidence_threshold` (default 0.45), it deliberately leaves `response = None` instead of guessing, and lets the escalation gate handle it.
- **`tool_call_node`** — LLM decides which tool to call from `T.TOOL_DEFINITIONS` (real function-calling, not hardcoded intent handling). If required info (e.g. order number) is missing, it asks instead of calling a tool.
- **`escalation_gate_node`** — the design centerpiece. Escalates when: explicit human request, angry sentiment, low retrieval confidence (agent refused to guess), or `resolution_attempts >= settings.max_resolution_attempts`. Every escalation calls `tools.create_ticket` and records the reason.

Every node appends structured entries to `state["trace"]`, which is persisted on the `ChatMessage` row (`agent_trace` JSON column) and rendered live by `frontend/src/components/GlassBox.tsx`. When modifying or adding nodes, keep pushing to `_t(state, node_name, detail)` — the trace is what makes the agent's behavior legible in the UI and is treated as a first-class feature, not incidental logging.

`run_agent()` rebuilds the graph per call (`build_graph(db)` closes over the DB session via lambdas) and runs it synchronously to completion.

### Swappable integration points (by design)

- **LLM provider** (`app/services/llm_client.py`): `get_llm_client()` returns an `LLMClient` wrapping either OpenAI or DeepSeek (DeepSeek is OpenAI-API-compatible via `base_url`), selected by `LLM_PROVIDER` env var. `complete_json()` asks the model for raw JSON and strips markdown fences before parsing — there's no structured-output/tool-calling enforcement, so response format depends on the model following instructions.
- **Order/ticket backend** (`app/agent/tools.py`): `lookup_order_status` and `create_ticket` hit the local Postgres `Order`/`Ticket` tables as stand-ins for a real Shopify/Zendesk integration. The stated intent is that swapping in real APIs only touches this file — the graph nodes call `T.lookup_order_status` / `T.create_ticket` and don't know or care what's behind them.
- **Embeddings** (`app/services/embeddings.py`): local `sentence-transformers` (`all-MiniLM-L6-v2`, 384-dim, cached via `lru_cache`) — no embedding API key required. `EMBEDDING_DIM = 384` in `models.py` must stay in sync with whatever model is configured.

### Data model (`backend/app/models/models.py`)

- `KBArticle` — title/category/content + `Vector(384)` embedding column (pgvector). Retrieval in `tools.retrieve_kb` uses `.cosine_distance()`; similarity is reported as `1 - distance`.
- `Order` — mock order data keyed by `order_number` (format `NG-XXXX`).
- `ChatSession` — tracks `resolution_attempts` and `escalated`; `resolution_attempts` increments once per turn in `routes_chat.py`, independent of what happens inside the graph.
- `ChatMessage` — stores `agent_trace` (the glass-box data) alongside role/content.
- `Ticket` — created only via `tools.create_ticket`, always carries a `reason` string.

### Request flow (`backend/app/api/routes_chat.py`)

`POST /api/chat` — gets/creates a `ChatSession`, persists the incoming user message, reloads the full message history from the DB (not from client-sent state), runs the graph, persists the assistant reply + trace, and returns `ChatResponse` including `trace` for the frontend glass box. `backend/app/api/routes_admin.py` exposes read-only session/message/ticket listing for the admin-ish views.

### Frontend

Plain Vite + React + TypeScript + Tailwind, no state library or router. `frontend/src/pages/App.tsx` holds chat + glass box + ticket list; `frontend/src/components/GlassBox.tsx` renders the per-turn trace; `frontend/src/api/client.ts` is the API layer.

## Config

All backend settings are centralized in `app/core/config.py` (`pydantic-settings`, reads `backend/.env`). Notable knobs: `retrieval_confidence_threshold` and `max_resolution_attempts` directly control escalation behavior described above — changing them changes agent restraint, not just a display threshold.
