from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import Base, engine, ensure_pgvector, SessionLocal
from app.api import routes_chat, routes_admin

app = FastAPI(title="Nordlicht Gear Support Agent", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes_chat.router)
app.include_router(routes_admin.router)


@app.on_event("startup")
def on_startup():
    ensure_pgvector()
    Base.metadata.create_all(bind=engine)
    from app.seed.seed_data import seed
    db = SessionLocal()
    try:
        counts = seed(db)
        print(f"Seed: {counts}")
    finally:
        db.close()


@app.get("/health")
def health():
    return {"status": "ok"}
