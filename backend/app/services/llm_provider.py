"""Modular LLM provider abstraction.

Supports Google Gemini via direct REST (zero brittle SDK version coupling) and
cleanly falls back to an explicitly labelled extractive DemoFallback mode when
GEMINI_API_KEY is not configured or an API error occurs.

To add another provider (OpenAI, Groq, Ollama), subclass BaseLLMProvider and
register it inside get_llm_provider().
"""
from __future__ import annotations

import json
import re
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Optional

import httpx

from app.core.config import settings


@dataclass
class LLMResponse:
    text: str
    provider: str
    model_name: str
    mode: str  # "online" | "demo-fallback"
    latency_ms: int = 0
    tokens_in: int = 0
    tokens_out: int = 0
    error: Optional[str] = None


class BaseLLMProvider(ABC):
    provider_name: str = "base"

    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        *,
        system_instruction: str = "",
        json_mode: bool = False,
        temperature: float = 0.2,
    ) -> LLMResponse: ...


class GeminiProvider(BaseLLMProvider):
    provider_name = "gemini"

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def is_configured(self) -> bool:
        return bool(self.api_key and not self.api_key.startswith("YOUR_"))

    async def generate(
        self,
        prompt: str,
        *,
        system_instruction: str = "",
        json_mode: bool = False,
        temperature: float = 0.2,
    ) -> LLMResponse:
        if not self.is_configured():
            return LLMResponse(
                text="",
                provider=self.provider_name,
                model_name=self.model,
                mode="demo-fallback",
                error="GEMINI_API_KEY is not set in backend/.env.",
            )

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        body: dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": temperature},
        }
        if system_instruction:
            body["systemInstruction"] = {"parts": [{"text": system_instruction}]}
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"

        t0 = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(url, params={"key": self.api_key}, json=body)
                latency = int((time.perf_counter() - t0) * 1000)
                if resp.status_code != 200:
                    return LLMResponse(
                        text="",
                        provider=self.provider_name,
                        model_name=self.model,
                        mode="demo-fallback",
                        latency_ms=latency,
                        error=f"Gemini API HTTP {resp.status_code}",
                    )
                data = resp.json()
                candidates = data.get("candidates", [])
                text = ""
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    text = "".join(p.get("text", "") for p in parts)
                usage = data.get("usageMetadata", {})
                return LLMResponse(
                    text=text,
                    provider=self.provider_name,
                    model_name=self.model,
                    mode="online",
                    latency_ms=latency,
                    tokens_in=int(usage.get("promptTokenCount", 0)),
                    tokens_out=int(usage.get("candidatesTokenCount", 0)),
                )
        except Exception as exc:
            latency = int((time.perf_counter() - t0) * 1000)
            return LLMResponse(
                text="",
                provider=self.provider_name,
                model_name=self.model,
                mode="demo-fallback",
                latency_ms=latency,
                error=f"Gemini request failed: {type(exc).__name__}",
            )


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Safely parse JSON even if wrapped in markdown fences."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.S)
        if not match:
            raise
        return json.loads(match.group(0))


def get_llm_provider() -> GeminiProvider:
    return GeminiProvider(api_key=settings.GEMINI_API_KEY, model=settings.GEMINI_MODEL)
