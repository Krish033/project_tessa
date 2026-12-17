import asyncio
import uuid
from typing import List, Optional, Tuple

from sqlalchemy import select

from microservices.harness.app.context.tokenizor import tokenizer
from shared.config.database import AsyncSessionLocal
from shared.config.logging import get_logger
from shared.database.models.models import ContextSummary
from shared.rabbitmq import get_rabbitmq

logger = get_logger(__name__)

COMPACTION_TRIGGER = 5    # Compress when ctx hits this many messages (for testing)
MESSAGES_TO_COMPRESS = 3  # How many oldest messages to summarize
MESSAGES_TO_KEEP = 2      # How many most-recent messages to retain after summary

# Track conversations currently summarizing in background to avoid duplicate jobs
_in_flight_conversations: set[str] = set()


class Summarizer:
    """Summarizes conversation batches in the background via RabbitMQ (intelligence.ask)
    and persists results to the context_summaries table without blocking the main response.
    """

    def __init__(self, llm=None):
        self.llm = llm

    async def load_latest_summary(self, conversation_id: str) -> Tuple[str, Optional[str]]:
        """Load all ContextSummary rows for a conversation in chronological order."""
        try:
            conv_uuid = uuid.UUID(str(conversation_id))
        except ValueError:
            return "", None

        try:
            async with AsyncSessionLocal() as session:
                stmt = (
                    select(ContextSummary)
                    .where(ContextSummary.conversation_id == conv_uuid)
                    .order_by(ContextSummary.created_at.asc())
                )
                result = await session.execute(stmt)
                records = result.scalars().all()
                if not records:
                    return "", None

                combined = "\n\n".join(r.summary.strip() for r in records if r.summary and r.summary.strip())
                last_msg_id = None
                for r in reversed(records):
                    if r.last_message_id:
                        last_msg_id = str(r.last_message_id)
                        break
                return combined, last_msg_id
        except Exception as exc:
            logger.warning("load_latest_summary_failed", conversation_id=conversation_id, error=str(exc))
            return "", None

    def schedule_compaction(
        self,
        ctx: List[dict],
        conversation_id: str,
        loaded_summary: str = "",
    ) -> None:
        """Trigger non-blocking background summarization if ctx >= COMPACTION_TRIGGER."""
        if len(ctx) < COMPACTION_TRIGGER:
            return
        if conversation_id in _in_flight_conversations:
            return

        _in_flight_conversations.add(conversation_id)
        asyncio.create_task(
            self._compact_in_background(list(ctx), conversation_id, loaded_summary)
        )

    async def maybe_compact(
        self,
        ctx: List[dict],
        conversation_id: str,
        loaded_summary: str = "",
    ) -> Tuple[List[dict], str]:
        """Non-blocking compaction hook: schedules background summarization and returns immediately."""
        self.schedule_compaction(ctx, conversation_id, loaded_summary)
        return ctx, loaded_summary

    async def _compact_in_background(
        self,
        remaining: List[dict],
        conversation_id: str,
        loaded_summary: str = "",
    ) -> None:
        try:
            current_summary = loaded_summary
            while len(remaining) >= COMPACTION_TRIGGER:
                to_compress = remaining[:MESSAGES_TO_COMPRESS]
                remaining = remaining[MESSAGES_TO_COMPRESS:]

                messages_for_llm = [
                    {
                        "role": m["role"] if m.get("role") not in ("output", "tool") else "user",
                        "content": m.get("content", ""),
                    }
                    for m in to_compress
                ]
                last_message_id = to_compress[-1].get("id", "") if to_compress else ""

                current_summary = await self.summarize(
                    messages=messages_for_llm,
                    conversation_id=conversation_id,
                    last_message_id=last_message_id,
                    prior_summary=current_summary,
                )
                logger.info(
                    "background_summarization_complete",
                    conversation_id=conversation_id,
                    remaining_messages=len(remaining),
                    summary_length=len(current_summary),
                )
        except Exception as exc:
            logger.warning(
                "background_summarization_failed",
                conversation_id=conversation_id,
                error=str(exc),
            )
        finally:
            _in_flight_conversations.discard(conversation_id)

    async def summarize(
        self,
        messages: List[dict],
        conversation_id: str,
        last_message_id: str,
        prior_summary: str = "",
    ) -> str:
        """Summarize messages via RabbitMQ (intelligence.ask) or local LLM and save to DB."""
        transcript = "\n".join(
            f"{m.get('role', '').upper()}: {m.get('content', '')}" for m in messages
        )

        prompt_text = (
            "You are a concise summarizer. "
            "Summarize the following conversation into a short paragraph "
            "capturing all key facts, decisions, and context. "
            "Output only the summary, no preamble.\n\n"
            f"Conversation to summarize:\n\n{transcript}"
        )

        if self.llm is not None:
            llm_messages = [{"role": "user", "content": prompt_text}]
            if hasattr(self.llm, "run_stream"):
                _, summary_text = await self.llm.run_stream(llm_messages)
            else:
                summary_text = await asyncio.to_thread(self.llm.run, llm_messages)
        else:
            rabbit = get_rabbitmq()
            res = await rabbit.rpc_call(
                "intelligence.ask",
                {"prompt": prompt_text, "history": []},
                timeout=60.0,
            )
            if res.get("status") == "error" or res.get("error"):
                raise RuntimeError(res.get("error") or "Summarizer intelligence.ask failed")
            summary_text = res.get("answer") or ""

        summary_text = summary_text.strip()
        if not summary_text:
            return prior_summary

        token_count = tokenizer.count(summary_text)
        await self._save(conversation_id, summary_text, last_message_id, token_count)
        return summary_text

    async def _save(
        self,
        conversation_id: str,
        summary: str,
        last_message_id: str,
        token_count: int,
    ) -> None:
        try:
            conv_uuid = uuid.UUID(str(conversation_id))
            msg_uuid: Optional[uuid.UUID] = None
            if last_message_id:
                try:
                    msg_uuid = uuid.UUID(str(last_message_id))
                except ValueError:
                    msg_uuid = None

            async with AsyncSessionLocal() as db:
                db.add(
                    ContextSummary(
                        id=uuid.uuid4(),
                        conversation_id=conv_uuid,
                        summary=summary,
                        last_message_id=msg_uuid,
                        token_count=token_count,
                    )
                )
                await db.commit()
        except Exception as exc:
            logger.warning("save_context_summary_failed", conversation_id=conversation_id, error=str(exc))
