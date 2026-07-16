from pydantic import BaseModel
from datetime import datetime


class ChatRequest(BaseModel):
    session_id: str | None = None
    customer_email: str | None = None
    message: str


class ChatResponse(BaseModel):
    session_id: str
    response: str
    escalated: bool
    escalation_reason: str | None
    trace: list[dict]


class MessageOut(BaseModel):
    role: str
    content: str
    agent_trace: list[dict] | dict | None
    created_at: datetime

    class Config:
        from_attributes = True


class SessionOut(BaseModel):
    id: str
    customer_email: str | None
    escalated: bool
    resolution_attempts: int
    created_at: datetime

    class Config:
        from_attributes = True


class TicketOut(BaseModel):
    id: str
    session_id: str
    subject: str
    body: str
    priority: str
    reason: str
    created_at: datetime

    class Config:
        from_attributes = True
