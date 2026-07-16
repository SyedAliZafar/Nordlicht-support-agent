"""Swappable LLM client — same pattern as the document-processing platform."""
import json
from openai import OpenAI
from app.core.config import settings


class LLMClient:
    def __init__(self, api_key: str, model: str, base_url: str | None = None):
        self.client = OpenAI(api_key=api_key, base_url=base_url) if base_url else OpenAI(api_key=api_key)
        self.model = model

    def complete(self, system_prompt: str, messages: list[dict], temperature: float = 0.3) -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "system", "content": system_prompt}, *messages],
            temperature=temperature,
        )
        return response.choices[0].message.content.strip()

    def complete_json(self, system_prompt: str, user_prompt: str, json_schema: dict) -> dict:
        raw = self.complete(
            system_prompt,
            [{
                "role": "user",
                "content": (
                    f"{user_prompt}\n\nRespond with ONLY a JSON object matching this schema, "
                    f"no markdown fences:\n{json.dumps(json_schema)}"
                ),
            }],
            temperature=0,
        )
        raw = raw.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(raw)


def get_llm_client() -> LLMClient:
    if settings.llm_provider == "openai":
        return LLMClient(settings.openai_api_key, settings.openai_model)
    return LLMClient(settings.deepseek_api_key, settings.deepseek_model, settings.deepseek_base_url)
