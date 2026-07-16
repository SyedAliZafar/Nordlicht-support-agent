# Project Context

## What this is

A portfolio/demo project: an AI customer support agent for a fictional outdoor gear store, "Nordlicht Gear." It's built to demonstrate a production-patterned agent architecture (stateful LangGraph graph, not a single prompt wrapper) to a technical evaluator — likely for a job application, freelance pitch, or client demo.

## Why it's built this way

- **Restraint as the feature.** The design centerpiece is the escalation gate: the agent explicitly refuses to guess when retrieval confidence is low, and hands off to a human with a logged reason rather than hallucinating. Most chatbot demos showcase what the bot can answer; this one showcases what it deliberately won't attempt.
- **Full trace transparency.** Every graph node appends to a trace that's persisted with each message and rendered live in the "glass box" UI panel — routing decision, retrieval hits with similarity scores, tool calls with arguments/results, and escalation reasoning. This is meant to make the system visibly a graph with real decision points, not an opaque API call.
- **Low-friction to run.** Embeddings run locally via sentence-transformers, so the only external dependency is one LLM API key (OpenAI or DeepSeek, swappable via env var). Everything else runs via `docker compose up --build`.
- **Swap points are deliberate.** Order lookups and ticket creation go through `backend/app/agent/tools.py` against a local Postgres mock — the stated design goal is that plugging in a real Shopify/Zendesk integration only touches that one file, leaving the graph itself untouched. This is meant to demonstrate that the architecture generalizes to a real client's stack.

## Try it

Once running (see CLAUDE.md for setup commands):
- "Where is my order NG-1042?" → order lookup tool call
- "What's your return policy?" → RAG answer from seeded KB
- "I want to talk to a human!" → immediate escalation

## Status

No test suite or CI/lint config exists yet. Treat this as an actively-evolving demo rather than a hardened production service — see CLAUDE.md for the technical architecture and swappable integration points.
