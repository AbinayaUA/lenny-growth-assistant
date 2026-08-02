from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: str | None = Field(
        default=None,
        description="Existing chat session ID. When provided, history is loaded and messages are persisted.",
    )
    llm_provider: str | None = Field(
        default=None,
        description="LLM backend override: 'anthropic' or 'ollama'. Falls back to LLM_PROVIDER env var.",
    )
    skill: str | None = Field(
        default=None,
        description="Optional generation skill, e.g. 'ship30for30' for Ship30-style essays.",
    )
    api_key: str | None = Field(
        default=None,
        description="Optional API key for the selected LLM provider.",
    )


class CreateSessionRequest(BaseModel):
    title: str = Field(default="New Conversation", min_length=1, max_length=200)


class ChatSession(BaseModel):
    id: str
    title: str
    created_at: str | None = None


class ChatMessage(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    metadata: dict | None = None
    created_at: str | None = None


class SourceChunk(BaseModel):
    id: str
    content: str
    metadata: dict | None = None
    similarity: float | None = None


class ChatResponse(BaseModel):
    reply: str
    artifact: str | None = None
    sources: list[SourceChunk] = []
    session_id: str | None = None
    model: str | None = None
    skill: str | None = None
    latency_ms: float | None = None
    transcript_retrieval_enabled: bool | None = None
    timings: dict | None = None
    diagnostics: dict | None = None


class IngestRequest(BaseModel):
    content: str = Field(..., min_length=1)
    metadata: dict | None = None


class IngestResponse(BaseModel):
    chunks_created: int
    message: str


class HealthResponse(BaseModel):
    status: str
