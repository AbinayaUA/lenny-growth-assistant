# Architecture Document: Lenny Growth Assistant

## 1. High-level system architecture
The Lenny Growth Assistant is a full-stack, AI-powered conversational web application. It follows a three-tier architecture:
- **Client (Frontend)**: A React Single Page Application (SPA) built with Vite that provides a dual-pane interface for chatting and viewing generated artifacts (HTML/Markdown).
- **Server (Backend)**: A modular FastAPI Python backend that handles intent routing, orchestrates the Retrieval-Augmented Generation (RAG) pipeline, and provides an abstraction layer to toggle between cloud and local Large Language Models (LLMs).
- **Data (Database & Logging)**: A Supabase Postgres database utilizing the `pgvector` extension for vector similarity search and conversation persistence, alongside a local file-based logging system (`agent_logs/`) for agent diagnostics.

## 2. Frontend and Backend interaction
- **Communication Protocol**: The frontend communicates with the backend exclusively via RESTful HTTP APIs.
- **Payload & State**: The React frontend (`App.tsx`, `ChatSidebar.tsx`) sends the user's message and optionally a user-selected skill to the `POST /api/chat` endpoint.
- **Parsing Artifacts**: Upon receiving a JSON response containing the LLM reply, the frontend uses a custom utility (`parseArtifact`) to detect code blocks (like HTML or Markdown). The conversational response is displayed in the chat pane, while any detected code is rendered interactively in a resizable side panel (`ArtifactViewer.tsx`).

## 3. FastAPI architecture
- **Framework**: FastAPI (served via Uvicorn).
- **Structure**: The backend is highly modular, split into:
  - `routes/`: API endpoint definitions (`chat.py`, `ingest.py`).
  - `services/`: Core business logic modules including `rag.py`, `embed.py`, `supabase_client.py`, and `llm_factory.py`.
  - `models/`: Pydantic schemas for request and response validation.
- **Request Flow**: Requests enter through `main.py`, pass through CORS middleware, and are routed to controllers. Pydantic validates incoming data, passing it to services where core execution happens, and finally returning a structured Pydantic response model.

## 4. Agent routing logic
When a user submits a message, `routes/chat.py` determines the agent's intent based on the `skill` parameter. 
- **Auto-routing**: If the user selects "Auto" (the default), the system runs a regex/keyword-based matching algorithm against the user's query:
  - `html_keywords` (e.g., "landing page", "ui", "css") routes to HTML Artifact.
  - `markdown_keywords` (e.g., "readme", "prd", "proposal") routes to Markdown Artifact.
  - `ship30_keywords` (e.g., "essay", "blog", "newsletter") routes to Ship30for30.
- **Fallback**: If no keywords match, the request defaults to the "Standard" skill.
- **Explicit Override**: If a user selects a specific skill in the UI, that skill overrides the auto-detection algorithm.

## 5. Skill routing
Each mapped skill dictates the `system_prompt` (from `prompts.py`) and controls whether RAG is enabled:
- **Auto**: Acts as the dispatcher to the skills below based on keyword detection.
- **Standard**: Uses `STANDARD_QA_PROMPT`. RAG is always enabled. Max tokens: 1024.
- **Ship30**: Uses `SHIP30_PROMPT`. RAG is always enabled. Retrieves extra chunks and compresses them to bullets. Max tokens: 2500.
- **HTML Artifact**: Uses `HTML_ARTIFACT_PROMPT`. RAG is *conditionally* enabled only if specific `rag_keywords` (like "lenny" or "podcast") are detected in the prompt. Max tokens: 4096.
- **Markdown Artifact**: Uses `MARKDOWN_ARTIFACT_PROMPT`. RAG is *conditionally* enabled similarly to the HTML Artifact skill. Max tokens: 4096.

## 6. RAG pipeline
The Retrieval-Augmented Generation pipeline is orchestrated in `services/rag.py`:
1. **History Retrieval**: Fetches past conversation history from Supabase (`chat_messages`).
2. **Cache Check**: Checks an in-memory `RAG_CACHE` `(session_id, query, skill)` to avoid redundant DB hits.
3. **Retrieval**: If cache miss, embeds the user query using `sentence-transformers` (`services/embed.py`) and queries Supabase's `match_documents` RPC for the top-k chunks.
4. **Deduplication**: Retained chunks are deduplicated by content.
5. **Token Management**: The system estimates tokens and truncates the context array if it exceeds `MAX_PROMPT_TOKENS`.
6. **Prompt Assembly**: The retrieved chunks are formatted with metadata (Episode, Speaker, Timestamp) and injected into the `{{RETRIEVED_CONTEXT}}` variable in the system prompt.

## 7. Database schema
The Supabase PostgreSQL database consists of three primary tables:
- **`documents`**:
  - `id` (UUID)
  - `content` (TEXT)
  - `metadata` (JSONB)
  - `embedding` (VECTOR, provided by `pgvector`)
  - `created_at` (TIMESTAMPTZ)
- **`chat_sessions`**:
  - `id` (UUID)
  - `title` (TEXT)
  - `created_at` (TIMESTAMPTZ)
- **`chat_messages`**:
  - `id` (UUID)
  - `session_id` (UUID, FK to `chat_sessions`)
  - `role` (TEXT, e.g., 'user', 'assistant')
  - `content` (TEXT)
  - `metadata` (JSONB, stores timings, diagnostics, sources)
  - `created_at` (TIMESTAMPTZ)

## 8. API endpoints
| Method | Route | Description |
|---|---|---|
| `GET` | `/health` | Service health check |
| `POST` | `/api/chat` | Main chat endpoint; processes query, runs RAG, returns LLM response |
| `POST` | `/api/chat/sessions` | Creates a new chat session |
| `GET` | `/api/chat/sessions` | Lists all chat sessions |
| `GET` | `/api/chat/sessions/{session_id}/messages` | Retrieves message history for a session |
| `POST` | `/api/ingest` | Chunks and embeds text into the vector database |

## 9. LLM toggle and BYOK implementation
- **Factory Pattern**: Handled by `services/llm_factory.py`.
- **Dynamic Routing**: The `get_llm_generator()` function reads the requested `llm_provider` (or defaults to the env variable config) and dynamically routes to the appropriate service module (`anthropic_client.py` or `ollama_client.py`).
- **Bring-Your-Own-Key (BYOK)**: To support cloud models securely without persisting user keys, the React frontend stores the Anthropic API key in `sessionStorage` (cleared on tab close). The key is passed via the `api_key` field in the `ChatRequest` payload. The `llm_factory.py` passes this dynamic key directly to the Anthropic client upon generation.
- **Standardized Output**: `generate_llm_answer()` abstracts the underlying provider, passing the assembled prompt, history, max tokens, and dynamic API key, and returns a standardized answer string regardless of the selected model.

## 10. Folder structure
```text
lenny-growth-assistant/
├── backend/
│   ├── config.py
│   ├── main.py
│   ├── prompts.py
│   ├── models/             # Pydantic schemas (e.g., schemas.py)
│   ├── routes/             # API Controllers (chat.py, ingest.py)
│   └── services/           # Business Logic
│       ├── agent_logger.py
│       ├── anthropic_client.py
│       ├── embed.py
│       ├── llm_factory.py
│       ├── ollama_client.py
│       ├── rag.py
│       └── supabase_client.py
├── frontend/
│   ├── src/
│   │   ├── components/     # React components (ChatSidebar, ArtifactViewer, etc.)
│   │   ├── utils/          # Utilities (parseArtifact.ts)
│   │   ├── types/          # TS Interfaces
│   │   └── App.tsx         # Main Application Entry
│   ├── package.json
│   └── vite.config.ts
├── agent_logs/             # JSON interaction logs
├── PRD.md                  # Product Requirements
└── ARCHITECTURE.md         # Architecture Documentation
```

## 11. Sequence diagram

![System Overview](docs/images/system-overview.JPEG)

The high-level request sequence is:
`User` → `Frontend` → `FastAPI` → `LLM Factory` → `Ollama OR Claude` → `Response`

**Note**: Provider selection is entirely independent from:
- Skill Routing
- Intent Detection
- RAG Retrieval
