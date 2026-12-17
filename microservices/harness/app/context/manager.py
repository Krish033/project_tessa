import asyncio
import json
import uuid
from datetime import datetime
from typing import Dict, List, Optional

from sqlalchemy import select

from shared.config.database import AsyncSessionLocal
from shared.config.prompt import SYSTEM_PROMPT
from shared.database.models import Setting
from microservices.harness.app.tools.retriever import ToolRetriever
from microservices.harness.app.context.tokenizor import tokenizer
from microservices.harness.app.context.summerizer import Summarizer
from shared.database.models.data_pipeline import DataPipeline
from microservices.harness.brain.ltm import LongTermMemoryManager


class ContextManager:
    """Coordinates conversation context, tools, and token budget for LLM inference."""

    def __init__(
        self,
        conversation_id: str,
        llm=None,
        data_pipeline: Optional[DataPipeline] = None,
        summarizer: Optional[Summarizer] = None,
        retriever: Optional[ToolRetriever] = None,
        ltm: Optional[LongTermMemoryManager] = None,
        persist: bool = False,
    ):
        if not conversation_id:
            raise ValueError("conversation_id (chat_id) is required")
        self.conversation_id = conversation_id
        self.llm = llm
        self.persist = persist
        self.data_pipeline = data_pipeline or (DataPipeline() if persist else None)
        self.summarizer = summarizer or Summarizer(llm)
        self.tr = retriever or ToolRetriever()
        self.ltm = ltm or LongTermMemoryManager()

        self.ctx: List[dict] = []
        self.loaded_summary: str = ""


    async def load(self) -> None:
        if self.data_pipeline:
            self.ctx, self.loaded_summary = await self.data_pipeline.load(self.conversation_id)


    def add(self, role: str, content: str) -> None:
        msg_id = str(uuid.uuid4())
        self.ctx.append({"id": msg_id, "role": role, "content": content})
        if self.persist and self.data_pipeline:
            self.data_pipeline.persist_message(self.conversation_id, msg_id, role, content)


    def get_latest_user_prompt(self) -> str:
        for msg in reversed(self.ctx):
            if msg.get("role") == "user" and msg.get("content"):
                return msg["content"]
        return ""



    async def build(self) -> List[Dict[str, str]]:
        prompt = self.get_latest_user_prompt()

        # 0. Load latest summary from DB and slice already-summarized messages
        if self.summarizer and not self.loaded_summary:
            saved_summary, last_msg_id = await self.summarizer.load_latest_summary(self.conversation_id)
            if saved_summary:
                self.loaded_summary = saved_summary
            if last_msg_id and self.ctx:
                for idx, msg in enumerate(self.ctx):
                    if str(msg.get("id", "")) == str(last_msg_id):
                        self.ctx = self.ctx[idx + 1 :]
                        break

        # 1. Compute query embedding once and retrieve tools + memories in parallel
        if prompt:
            query_embedding = await self.ltm.embedder.embed(prompt)
            tools, ltm_records = await asyncio.gather(
                self.tr.aretrieve(prompt, query_embedding=query_embedding),
                self.ltm.get_memories("global", query=prompt, query_embedding=query_embedding),
            )
        else:
            tools, ltm_records = [], []
        ltm_facts = [m.content for m in ltm_records if getattr(m, "content", None)]

        # 2. Schedule non-blocking background compaction if ctx >= COMPACTION_TRIGGER
        if self.summarizer:
            self.ctx, self.loaded_summary = await self.summarizer.maybe_compact(
                self.ctx, self.conversation_id, self.loaded_summary
            )

        # 3. Compose system message
        now_str = datetime.now().astimezone().strftime("%A, %Y-%m-%d %H:%M %Z")
        system_parts = [f"Current date and time: {now_str}"]

        try:
            async with AsyncSessionLocal() as session:
                res = await session.execute(
                    select(Setting)
                    .where(Setting.category == "profile", Setting.key == "user_profile")
                    .order_by(Setting.updated_at.desc())
                    .limit(1)
                )
                profile_row = res.scalar_one_or_none()
                if profile_row and isinstance(profile_row.value, dict):
                    uname = (profile_row.value.get("username") or "").strip()
                    g_inst = (profile_row.value.get("global_instructions") or "").strip()
                    if uname:
                        system_parts.append(f"User name: {uname}")
                    if g_inst:
                        system_parts.append(f"Global user instructions:\n{g_inst}")
        except Exception:
            pass

        if self.loaded_summary:
            system_parts.append(f"Previous conversation summary:\n{self.loaded_summary}")
        if ltm_facts:
            system_parts.append("Relevant long-term memory:\n" + "\n".join(f"- {f}" for f in ltm_facts))
        system_parts.append(SYSTEM_PROMPT)
        system_parts.append(f"Available Tools:\n{json.dumps(tools, indent=2) if tools else '[]'}")

        # 4. Assemble ChatML messages
        messages = [{"role": "system", "content": "\n\n".join(system_parts)}]
        for msg in self.ctx:
            role = "user" if msg.get("role") in ("output", "tool") else msg.get("role", "user")
            messages.append({"role": role, "content": msg.get("content", "")})

        return tokenizer.enforce_budget(messages)
