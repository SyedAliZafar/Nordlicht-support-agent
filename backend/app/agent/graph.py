"""
The support agent graph.

    ┌─────────┐
    │ router  │ classifies intent + sentiment
    └────┬────┘
         │
   ┌─────┼──────────────┐
   ▼     ▼              ▼
 [rag] [tools]    [escalate]  ← angry / explicit human request / attempts exhausted
   │     │              │
   ▼     ▼              │
 ┌───────────┐          │
 │ escalation │─────────┤   gate re-checks after answer attempts:
 │   gate     │         │   low retrieval confidence → escalate
 └─────┬─────┘          ▼
       ▼            create ticket + handoff message
    respond

Every node appends to state["trace"], which is persisted with the message
and rendered live in the admin glass-box panel.
"""
from typing import TypedDict, Literal
from langgraph.graph import StateGraph, END
from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.llm_client import get_llm_client
from app.agent import tools as T


class AgentState(TypedDict):
    session_id: str
    customer_email: str | None
    messages: list[dict]          # [{role, content}]
    intent: str | None            # question | order_action | complaint | human_request
    sentiment: str | None         # neutral | frustrated | angry
    retrieval_hits: list[dict]
    retrieval_confidence: float
    tool_calls: list[dict]        # [{tool, args, result}]
    resolution_attempts: int
    escalate: bool
    escalation_reason: str | None
    response: str | None
    trace: list[dict]             # glass-box log


def _t(state: AgentState, node: str, detail: dict) -> None:
    state["trace"].append({"node": node, **detail})


# ---------------------------------------------------------------- router

ROUTER_SYSTEM = (
    "You are the intake router for Nordlicht Gear customer support. Classify the "
    "customer's latest message. intent is one of: question (answerable from policies/"
    "docs), order_action (needs an order lookup or account action), complaint, "
    "human_request (explicitly asks for a person). sentiment is one of: neutral, "
    "frustrated, angry."
)


def router_node(state: AgentState) -> AgentState:
    client = get_llm_client()
    last_user = state["messages"][-1]["content"]
    result = client.complete_json(
        ROUTER_SYSTEM,
        f"Customer message: {last_user}",
        {"type": "object", "properties": {
            "intent": {"type": "string"},
            "sentiment": {"type": "string"},
        }},
    )
    state["intent"] = result.get("intent", "question")
    state["sentiment"] = result.get("sentiment", "neutral")
    _t(state, "router", {"intent": state["intent"], "sentiment": state["sentiment"]})
    return state


def route_after_router(state: AgentState) -> Literal["rag_answer", "tool_call", "escalation_gate"]:
    if state["intent"] == "human_request" or state["sentiment"] == "angry":
        return "escalation_gate"
    if state["intent"] == "order_action":
        return "tool_call"
    return "rag_answer"


# ---------------------------------------------------------------- RAG

RAG_SYSTEM = (
    "You are the support assistant for Nordlicht Gear, an outdoor equipment store. "
    "Answer ONLY from the provided knowledge base excerpts. If the excerpts don't "
    "contain the answer, say you don't have that information — do not guess or "
    "invent policies. Be concise and friendly."
)


def rag_answer_node(state: AgentState, db: Session) -> AgentState:
    last_user = state["messages"][-1]["content"]
    hits = T.retrieve_kb(db, last_user)
    state["retrieval_hits"] = hits
    state["retrieval_confidence"] = max((h["similarity"] for h in hits), default=0.0)
    _t(state, "rag_answer", {
        "hits": [{"title": h["title"], "similarity": h["similarity"]} for h in hits],
        "confidence": state["retrieval_confidence"],
    })

    if state["retrieval_confidence"] < settings.retrieval_confidence_threshold:
        # don't attempt an answer from weak context — let the gate decide
        state["response"] = None
        return state

    context = "\n\n".join(f"[{h['title']}]\n{h['content']}" for h in hits)
    client = get_llm_client()
    state["response"] = client.complete(
        RAG_SYSTEM,
        [*state["messages"][:-1], {
            "role": "user",
            "content": f"Knowledge base excerpts:\n{context}\n\nCustomer question: {last_user}",
        }],
    )
    return state


# ---------------------------------------------------------------- tools

TOOL_SYSTEM = (
    "You are the support assistant for Nordlicht Gear. The customer needs an order "
    "action. Decide which tool to call. If they haven't given an order number, ask "
    "for it instead of calling a tool (respond with tool=null and a message)."
)


def tool_call_node(state: AgentState, db: Session) -> AgentState:
    client = get_llm_client()
    last_user = state["messages"][-1]["content"]
    decision = client.complete_json(
        TOOL_SYSTEM,
        f"Available tools: {T.TOOL_DEFINITIONS}\n"
        f"Conversation so far: {state['messages']}\n"
        f"Latest message: {last_user}",
        {"type": "object", "properties": {
            "tool": {"type": ["string", "null"]},
            "args": {"type": "object"},
            "message_if_no_tool": {"type": ["string", "null"]},
        }},
    )

    tool_name = decision.get("tool")
    if not tool_name:
        state["response"] = decision.get("message_if_no_tool") or "Could you share your order number (it looks like NG-XXXX)?"
        _t(state, "tool_call", {"decision": "no_tool", "reason": "missing information"})
        return state

    args = decision.get("args", {})
    if tool_name == "lookup_order_status":
        result = T.lookup_order_status(db, **args)
    elif tool_name == "create_ticket":
        result = T.create_ticket(db, state["session_id"], **args)
    else:
        result = {"error": f"unknown tool {tool_name}"}

    state["tool_calls"].append({"tool": tool_name, "args": args, "result": result})
    _t(state, "tool_call", {"tool": tool_name, "args": args, "result": result})

    # compose a response grounded in the tool result
    state["response"] = client.complete(
        "You are the support assistant for Nordlicht Gear. Answer the customer using "
        "ONLY the tool result below. Be concise and friendly.",
        [*state["messages"], {
            "role": "user",
            "content": f"Tool result: {result}\n\nCompose the reply to the customer.",
        }],
    )
    return state


# ---------------------------------------------------------------- escalation gate

def escalation_gate_node(state: AgentState, db: Session) -> AgentState:
    reason = None
    if state["intent"] == "human_request":
        reason = "customer explicitly asked for a human"
    elif state["sentiment"] == "angry":
        reason = "customer is angry — de-escalating to a human"
    elif state["response"] is None and state["retrieval_confidence"] < settings.retrieval_confidence_threshold:
        reason = f"retrieval confidence {state['retrieval_confidence']:.2f} below threshold — refusing to guess"
    elif state["resolution_attempts"] >= settings.max_resolution_attempts:
        reason = "resolution attempts exhausted"

    if reason:
        state["escalate"] = True
        state["escalation_reason"] = reason
        _t(state, "escalation_gate", {"decision": "escalate", "reason": reason})

        last_user = state["messages"][-1]["content"]
        ticket_result = T.create_ticket(
            db,
            state["session_id"],
            subject=f"Escalated: {last_user[:80]}",
            body=f"Conversation escalated by agent. Reason: {reason}\n\nLast message: {last_user}",
            priority="high" if state["sentiment"] == "angry" else "normal",
            reason=reason,
        )
        state["tool_calls"].append({"tool": "create_ticket", "args": {"reason": reason}, "result": ticket_result})
        state["response"] = (
            "I've passed this to our support team — a human agent will follow up with you shortly. "
            f"Your ticket reference is {ticket_result['ticket_id'][:8]}."
        )
    else:
        state["escalate"] = False
        _t(state, "escalation_gate", {"decision": "resolved"})
    return state


# ---------------------------------------------------------------- graph assembly

def build_graph(db: Session):
    graph = StateGraph(AgentState)

    graph.add_node("router", router_node)
    graph.add_node("rag_answer", lambda s: rag_answer_node(s, db))
    graph.add_node("tool_call", lambda s: tool_call_node(s, db))
    graph.add_node("escalation_gate", lambda s: escalation_gate_node(s, db))

    graph.set_entry_point("router")
    graph.add_conditional_edges("router", route_after_router)
    graph.add_edge("rag_answer", "escalation_gate")
    graph.add_edge("tool_call", "escalation_gate")
    graph.add_edge("escalation_gate", END)

    return graph.compile()


def run_agent(db: Session, session_id: str, customer_email: str | None,
              messages: list[dict], resolution_attempts: int) -> AgentState:
    graph = build_graph(db)
    initial: AgentState = {
        "session_id": session_id,
        "customer_email": customer_email,
        "messages": messages,
        "intent": None,
        "sentiment": None,
        "retrieval_hits": [],
        "retrieval_confidence": 0.0,
        "tool_calls": [],
        "resolution_attempts": resolution_attempts,
        "escalate": False,
        "escalation_reason": None,
        "response": None,
        "trace": [],
    }
    return graph.invoke(initial)
