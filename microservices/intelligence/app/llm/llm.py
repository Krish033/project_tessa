from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any
from urllib.parse import urlparse, urlunparse

import httpx
import ollama
from sqlalchemy import select

from shared.config.database import AsyncSessionLocal
from shared.config.logging import get_logger
from shared.database.models import Setting

logger = get_logger(__name__)


def _build_base_url(url: str, port: int | None) -> str:
    """Normalize base URL and apply port override if URL has no explicit port."""
    cleaned = (url or "http://localhost:11434").strip().rstrip("/")
    if not port:
        return cleaned

    parsed = urlparse(cleaned)
    if parsed.port is not None:
        return cleaned

    hostname = parsed.hostname or "localhost"
    netloc = f"{hostname}:{port}"
    return urlunparse((parsed.scheme or "http", netloc, parsed.path, "", "", "")).rstrip("/")


class ConfiguredLLM:
    """Streaming LLM client initialized from the PostgreSQL settings table."""

    def __init__(self, config: dict[str, Any]) -> None:
        self.config = config
        self.name: str = config.get("name") or config.get("model_name") or "Unknown"
        self.provider: str = (config.get("provider") or "ollama").lower()
        self.model_name: str = config.get("model_name") or ""
        self.base_url: str = _build_base_url(
            config.get("url") or "http://localhost:11434",
            config.get("port"),
        )
        self.auth_key: str = config.get("auth_key") or ""
        self.temperature: float = float(config.get("temperature") if config.get("temperature") is not None else 0.7)
        self.max_tokens: int = int(config.get("max_tokens") if config.get("max_tokens") is not None else 4096)
        raw_headers = config.get("extra_headers")
        self.extra_headers: dict[str, str] = raw_headers if isinstance(raw_headers, dict) else {}

    @classmethod
    async def load_from_db(cls) -> ConfiguredLLM | None:
        """Load the default (or first available) LLM configuration from the settings table."""
        async with AsyncSessionLocal() as session:
            stmt = (
                select(Setting)
                .where(Setting.category == "llm")
                .order_by(Setting.created_at.asc())
            )
            result = await session.execute(stmt)
            records = result.scalars().all()

        if not records:
            return None

        chosen = None
        for record in records:
            val = record.value or {}
            if val.get("is_default"):
                chosen = val
                break

        if chosen is None:
            chosen = records[0].value or {}

        return cls(chosen)

    def _build_messages(self, prompt: str, history: list[dict[str, str]] | None = None) -> list[dict[str, str]]:
        messages: list[dict[str, str]] = []
        if history:
            for item in history:
                role = item.get("role", "user")
                content = item.get("content", "")
                if content:
                    messages.append({"role": role, "content": content})
        if prompt and (not messages or messages[-1].get("role") != "user" or messages[-1].get("content") != prompt):
            messages.append({"role": "user", "content": prompt})
        return messages

    async def stream(self, prompt: str, history: list[dict[str, str]] | None = None) -> AsyncIterator[str]:
        """Stream response tokens for the given prompt."""
        messages = self._build_messages(prompt, history)

        if self.provider == "ollama":
            async for chunk in self._stream_ollama(messages):
                yield chunk
            return

        if self.provider == "anthropic":
            async for chunk in self._stream_anthropic(messages):
                yield chunk
            return

        async for chunk in self._stream_openai_compatible(messages):
            yield chunk

    async def _stream_ollama(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        client = ollama.AsyncClient(host=self.base_url)
        use_json = any(
            m.get("role") == "system" and "valid json" in (m.get("content") or "").lower()
            for m in messages
        )
        chat_kwargs: dict[str, Any] = {
            "model": self.model_name,
            "messages": messages,
            "options": {
                "temperature": self.temperature,
                "num_predict": self.max_tokens,
            },
            "think": False,
            "keep_alive": -1,
            "stream": True,
        }
        if use_json:
            chat_kwargs["format"] = "json"

        stream = await client.chat(**chat_kwargs)
        async for chunk in stream:
            content = (chunk.get("message") or {}).get("content") or ""
            if content:
                yield content

    async def _stream_openai_compatible(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        endpoint = self.base_url
        if not endpoint.endswith("/chat/completions"):
            if not endpoint.endswith("/v1"):
                endpoint = f"{endpoint}/v1"
            endpoint = f"{endpoint}/chat/completions"

        headers: dict[str, str] = {"Content-Type": "application/json", **self.extra_headers}
        if self.auth_key:
            headers["Authorization"] = f"Bearer {self.auth_key}"

        payload = {
            "model": self.model_name,
            "messages": messages,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "stream": True,
        }

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream("POST", endpoint, headers=headers, json=payload) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    data_str = line[5:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue
                    choices = data.get("choices") or []
                    if not choices:
                        continue
                    delta = (choices[0].get("delta") or {}).get("content") or ""
                    if delta:
                        yield delta

    async def _stream_anthropic(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        endpoint = self.base_url
        if not endpoint.endswith("/messages"):
            if not endpoint.endswith("/v1"):
                endpoint = f"{endpoint}/v1"
            endpoint = f"{endpoint}/messages"

        headers: dict[str, str] = {
            "Content-Type": "application/json",
            "anthropic-version": "2023-06-01",
            **self.extra_headers,
        }
        if self.auth_key:
            headers["x-api-key"] = self.auth_key

        system_parts = [m["content"] for m in messages if m["role"] == "system"]
        chat_messages = [m for m in messages if m["role"] != "system"]

        payload: dict[str, Any] = {
            "model": self.model_name,
            "messages": chat_messages,
            "max_tokens": self.max_tokens,
            "temperature": self.temperature,
            "stream": True,
        }
        if system_parts:
            payload["system"] = "\n\n".join(system_parts)

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream("POST", endpoint, headers=headers, json=payload) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    data_str = line[5:].strip()
                    try:
                        data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue
                    if data.get("type") == "content_block_delta":
                        delta = (data.get("delta") or {}).get("text") or ""
                        if delta:
                            yield delta
