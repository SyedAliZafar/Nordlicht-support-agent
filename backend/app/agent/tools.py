"""
Agent tools.

Each tool is a plain function with a JSON-schema definition. The agent's
tool node decides which to call via LLM function-calling; execution happens
here against the local DB (standing in for a client's real order system /
helpdesk). Swapping the mock order lookup for a Shopify or Zendesk API call
changes this file only — the graph doesn't change.
"""
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.models.models import Order, Ticket, TicketPriority, ChatSession
from app.services.embeddings import embed
from app.models.models import KBArticle


TOOL_DEFINITIONS = [
    {
        "name": "lookup_order_status",
        "description": "Look up the status, tracking, and delivery estimate of a customer's order by order number.",
        "parameters": {
            "type": "object",
            "properties": {
                "order_number": {"type": "string", "description": "The order number, e.g. NG-1042"},
            },
            "required": ["order_number"],
        },
    },
    {
        "name": "create_ticket",
        "description": "Create a support ticket for a human agent. Use when the issue can't be resolved automatically.",
        "parameters": {
            "type": "object",
            "properties": {
                "subject": {"type": "string"},
                "body": {"type": "string", "description": "Summary of the issue and what was already tried"},
                "priority": {"type": "string", "enum": ["low", "normal", "high", "urgent"]},
                "reason": {"type": "string", "description": "Why this is being escalated"},
            },
            "required": ["subject", "body", "priority", "reason"],
        },
    },
]


def lookup_order_status(db: Session, order_number: str) -> dict:
    order = db.execute(select(Order).where(Order.order_number == order_number.strip().upper())).scalar_one_or_none()
    if order is None:
        return {"found": False, "message": f"No order found with number {order_number}"}
    return {
        "found": True,
        "order_number": order.order_number,
        "status": order.status.value,
        "items": order.items,
        "total": order.total,
        "tracking_number": order.tracking_number,
        "estimated_delivery": order.estimated_delivery,
    }


def create_ticket(db: Session, session_id: str, subject: str, body: str, priority: str, reason: str) -> dict:
    ticket = Ticket(
        session_id=session_id,
        subject=subject,
        body=body,
        priority=TicketPriority(priority),
        reason=reason,
    )
    db.add(ticket)
    session = db.get(ChatSession, session_id)
    if session:
        session.escalated = True
    db.commit()
    db.refresh(ticket)
    return {"ticket_id": ticket.id, "priority": priority, "message": "Ticket created — a human agent will follow up."}


def retrieve_kb(db: Session, query: str, k: int = 4) -> list[dict]:
    """pgvector cosine-distance retrieval over the knowledge base."""
    query_embedding = embed(query)
    results = db.execute(
        select(
            KBArticle,
            KBArticle.embedding.cosine_distance(query_embedding).label("distance"),
        )
        .order_by("distance")
        .limit(k)
    ).all()
    return [
        {
            "title": article.title,
            "category": article.category,
            "content": article.content,
            "similarity": round(1 - distance, 3),  # cosine similarity from distance
        }
        for article, distance in results
    ]
