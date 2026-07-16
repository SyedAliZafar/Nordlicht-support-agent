from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import ChatSession, ChatMessage
from app.schemas.api import ChatRequest, ChatResponse
from app.agent.graph import run_agent

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
def chat(request: ChatRequest, db: Session = Depends(get_db)):
    # get or create session
    session = db.get(ChatSession, request.session_id) if request.session_id else None
    if session is None:
        session = ChatSession(customer_email=request.customer_email)
        db.add(session)
        db.commit()
        db.refresh(session)

    db.add(ChatMessage(session_id=session.id, role="user", content=request.message))
    db.commit()

    # build message history for the agent
    history = [
        {"role": m.role, "content": m.content}
        for m in db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at)
        .all()
        if m.role in ("user", "assistant")
    ]

    final_state = run_agent(db, session.id, session.customer_email, history, session.resolution_attempts)

    response_text = final_state["response"] or "I'm sorry, something went wrong — let me connect you with a human."
    db.add(ChatMessage(
        session_id=session.id, role="assistant", content=response_text,
        agent_trace=final_state["trace"],
    ))
    session.resolution_attempts += 1
    if final_state["escalate"]:
        session.escalated = True
    db.commit()

    return ChatResponse(
        session_id=session.id,
        response=response_text,
        escalated=final_state["escalate"],
        escalation_reason=final_state["escalation_reason"],
        trace=final_state["trace"],
    )
