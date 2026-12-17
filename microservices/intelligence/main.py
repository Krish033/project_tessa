from __future__ import annotations

import sys
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from typing import Any

# Ensure root directory is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from microservices.intelligence.app.llm.llm import ConfiguredLLM
from shared.config.config import settings
from shared.config.logging import configure_logging, get_logger
from shared.rabbitmq import get_rabbitmq

logger = get_logger(__name__)

# Active LLM instance initialized from DB settings table on boot
_llm_instance: ConfiguredLLM | None = None


async def handle_ask_rpc(payload: dict[str, Any]) -> dict[str, Any]:
    """RabbitMQ RPC endpoint: intelligence.ask

    Arguments:
        prompt: str (required)
        history: list[dict] (optional)
        stream_id: str (optional) - if provided, streams token chunks to
            RabbitMQ event `intelligence.stream.{stream_id}`.
    """
    global _llm_instance

    prompt = (payload.get("prompt") or "").strip()
    history = payload.get("history") or []
    stream_id = payload.get("stream_id")

    if not prompt:
        return {"status": "error", "error": "prompt is required"}

    if _llm_instance is None:
        _llm_instance = await ConfiguredLLM.load_from_db()
        if _llm_instance is None:
            err_msg = "No LLM configuration found in settings table."
            if stream_id:
                await get_rabbitmq().publish_event(
                    f"intelligence.stream.{stream_id}",
                    {"stream_id": stream_id, "delta": "", "done": True, "error": err_msg},
                )
            return {"status": "error", "error": err_msg}

    rabbit = get_rabbitmq()
    chunks: list[str] = []

    try:
        async for delta in _llm_instance.stream(prompt, history=history):
            chunks.append(delta)
            if stream_id:
                await rabbit.publish_event(
                    f"intelligence.stream.{stream_id}",
                    {"stream_id": stream_id, "delta": delta, "done": False},
                )

        full_answer = "".join(chunks).strip()
        if stream_id:
            await rabbit.publish_event(
                f"intelligence.stream.{stream_id}",
                {
                    "stream_id": stream_id,
                    "delta": "",
                    "done": True,
                    "answer": full_answer,
                },
            )

        return {
            "status": "success",
            "answer": full_answer,
            "model": _llm_instance.model_name,
            "stream_id": stream_id,
        }
    except Exception as exc:
        logger.error("intelligence_ask_failed", error=str(exc))
        if stream_id:
            await rabbit.publish_event(
                f"intelligence.stream.{stream_id}",
                {"stream_id": stream_id, "delta": "", "done": True, "error": str(exc)},
            )
        return {"status": "error", "error": str(exc), "stream_id": stream_id}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _llm_instance
    configure_logging(debug=settings.debug)
    logger.info(f"Starting Intelligence Microservice on port {settings.intelligence_port}...")

    # Load and initialize LLM config from DB settings table on boot
    try:
        _llm_instance = await ConfiguredLLM.load_from_db()
        if _llm_instance:
            logger.info(
                "intelligence_llm_initialized",
                name=_llm_instance.name,
                provider=_llm_instance.provider,
                model=_llm_instance.model_name,
                url=_llm_instance.base_url,
            )
        else:
            logger.warning("intelligence_no_llm_configured_in_db")
    except Exception as db_err:
        logger.warning("intelligence_llm_init_failed", error=str(db_err))

    # Connect to RabbitMQ and register the single `intelligence.ask` endpoint
    rabbit = get_rabbitmq()
    try:
        await rabbit.connect("intelligence")
        await rabbit.register_rpc("intelligence.ask", handle_ask_rpc)
        logger.info("RabbitMQ RPC method registered: intelligence.ask")
    except Exception as err:
        logger.warning("rabbitmq_init_warning", error=str(err))

    yield

    logger.info("Shutting down Intelligence Service...")
    with suppress(Exception):
        await rabbit.disconnect()
    logger.info("Intelligence shutdown complete")


app = FastAPI(
    title="Tessa Intelligence Service",
    description="LLM Inference & Streaming Service (RabbitMQ-driven)",
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
async def health_check():
    rabbit = get_rabbitmq()
    return {
        "status": "healthy",
        "service": "intelligence",
        "port": settings.intelligence_port,
        "rabbitmq_connected": rabbit.is_connected,
        "llm_initialized": _llm_instance is not None,
        "llm_model": _llm_instance.model_name if _llm_instance else None,
        "llm_provider": _llm_instance.provider if _llm_instance else None,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "microservices.intelligence.main:app",
        host="0.0.0.0",
        port=settings.intelligence_port,
        reload=settings.debug,
    )
