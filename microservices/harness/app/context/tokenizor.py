import asyncio
import logging
from typing import Any, List, Optional

from sqlalchemy import select

from shared.config.config import config
from shared.config.database import AsyncSessionLocal
from shared.database.models import Setting

logger = logging.getLogger(__name__)

try:
    from transformers import AutoTokenizer
    _TRANSFORMERS_AVAILABLE = True
except ImportError:
    AutoTokenizer = None  # type: ignore[assignment]
    _TRANSFORMERS_AVAILABLE = False


class Tokenizer:
    """Counts tokens for context budget management using HuggingFace AutoTokenizer
    initialized from the LLM configuration in the PostgreSQL settings table.
    Falls back to a character-based heuristic (~4 chars/token) if unavailable.
    """

    def __init__(self) -> None:
        self.model_id: Optional[str] = None
        self.max_tokens: int = config.MAX_MODEL_TOKENS
        self._hf_tokenizer: Optional[Any] = None
        self._init_attempted: bool = False

    async def init_from_db(self) -> None:
        """Load the configured LLM model_name from the settings table and initialize AutoTokenizer."""
        self._init_attempted = True
        try:
            async with AsyncSessionLocal() as session:
                stmt = (
                    select(Setting)
                    .where(Setting.category == "llm")
                    .order_by(Setting.created_at.asc())
                )
                result = await session.execute(stmt)
                records = result.scalars().all()

            if not records:
                logger.warning("No LLM configuration found in settings table for tokenizer.")
                return

            chosen = None
            for record in records:
                val = record.value or {}
                if val.get("is_default"):
                    chosen = val
                    break
            if chosen is None:
                chosen = records[0].value or {}

            model_name = (chosen.get("model_name") or "").strip()
            if not model_name:
                logger.warning("Configured LLM in settings table has no model_name.")
                return

            self.model_id = model_name
            if chosen.get("max_tokens"):
                try:
                    self.max_tokens = int(chosen["max_tokens"])
                except (TypeError, ValueError):
                    pass

            await asyncio.to_thread(self._load_tokenizer, model_name)
        except Exception as exc:
            logger.warning(f"Failed to initialize tokenizer from settings table: {exc}")

    def _load_tokenizer(self, model_id: str) -> None:
        if not _TRANSFORMERS_AVAILABLE or AutoTokenizer is None:
            logger.warning("transformers.AutoTokenizer is not available; using fallback heuristic.")
            return
        try:
            self._hf_tokenizer = AutoTokenizer.from_pretrained(model_id)
            logger.info(f"Loaded AutoTokenizer for '{model_id}'")
        except Exception as exc:
            logger.warning(f"Could not load AutoTokenizer for '{model_id}', using fallback: {exc}")
            self._hf_tokenizer = None

    def count(self, text: Optional[str]) -> int:
        """Return token count for text."""
        if not text:
            return 0

        if self._hf_tokenizer is not None:
            try:
                return len(self._hf_tokenizer.encode(text))
            except Exception:
                pass

        # Fallback: ~4 chars per token approximation
        return max(1, len(text) // 4)

    def count_messages(self, messages: List[dict]) -> int:
        """Count total tokens across a list of message dicts (role + content)."""
        total = 0
        for msg in messages:
            total += self.count(msg.get("role", ""))
            total += self.count(msg.get("content", ""))
        return total

    def enforce_budget(self, messages: List[dict], headroom: int = 10_000) -> List[dict]:
        """Drop oldest non-system messages until total tokens fit within model budget."""
        budget = max(1000, self.max_tokens - headroom)
        while True:
            total = self.count_messages(messages)
            if total <= budget:
                break
            # Drop the oldest non-system message
            for i, m in enumerate(messages):
                if m.get("role") != "system":
                    messages.pop(i)
                    break
            else:
                break  # Only system prompt left
        return messages


# Module-level singleton
tokenizer = Tokenizer()
