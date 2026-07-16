from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Literal


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://supuser:suppass@localhost:5432/support_agent"
    redis_url: str = "redis://localhost:6379/0"

    llm_provider: Literal["openai", "deepseek"] = "deepseek"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o"
    deepseek_api_key: str = ""
    deepseek_model: str = "deepseek-chat"
    deepseek_base_url: str = "https://api.deepseek.com"

    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    retrieval_confidence_threshold: float = 0.45
    max_resolution_attempts: int = 2


settings = Settings()
