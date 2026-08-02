import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from config import AGENT_LOGS_DIR


def _ensure_logs_dir() -> Path:
    AGENT_LOGS_DIR.mkdir(parents=True, exist_ok=True)
    return AGENT_LOGS_DIR


def log_interaction(
    *,
    query: str,
    answer: str,
    retrieved_chunks: list[dict],
    latency_ms: float,
    session_id: str | None = None,
    model: str | None = None,
) -> str:
    logs_dir = _ensure_logs_dir()
    log_id = uuid.uuid4().hex[:12]
    timestamp = datetime.now(timezone.utc).isoformat()

    log_entry = {
        "id": log_id,
        "timestamp": timestamp,
        "session_id": session_id,
        "query": query,
        "answer": answer,
        "model": model,
        "latency_ms": round(latency_ms, 2),
        "retrieved_chunks": [
            {
                "id": chunk.get("id"),
                "similarity": chunk.get("similarity"),
                "content_preview": (chunk.get("content") or "")[:200],
                "metadata": chunk.get("metadata"),
            }
            for chunk in retrieved_chunks
        ],
    }

    filename = f"{timestamp.replace(':', '-').replace('.', '-')}_{log_id}.json"
    log_path = logs_dir / filename
    log_path.write_text(json.dumps(log_entry, indent=2), encoding="utf-8")

    return str(log_path)
