# System Design: The Lenny Growth Assistant

## Architecture Overview

The Lenny Growth Assistant follows a three-tier architecture: a React SPA frontend, a FastAPI backend orchestrating the RAG pipeline, and Supabase as the persistence and vector search layer. Agent logs are written to the filesystem for offline analysis.

## Directory Structure

```
lenny-growth-assistant/
├── backend/
│   ├── main.py              # FastAPI app entry point
│   ├── requirements.txt     # Python dependencies
│   └── .env.template        # Environment variable template
├── frontend/                # React application (to be scaffolded)
├── agent_logs/              # Agent interaction logs
├── PRD.md
└── design.md
```

## Backend (FastAPI)

### Responsibilities

- Expose HTTP endpoints for health checks and chat.
- Orchestrate the RAG pipeline: embed query → retrieve chunks → augment prompt → call Claude.
- Load configuration from environment variables (Supabase URL/key, Anthropic API key).
- Enable CORS for local frontend development.

### Entry Point

`main.py` initializes FastAPI with CORS middleware and a `GET /health` endpoint returning `{"status": "ok"}`.

### Planned Modules

| Module            | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `routes/chat.py`  | Chat endpoint, request/response models               |
| `services/rag.py` | Retrieval + prompt assembly + LLM call               |
| `services/embed.py` | sentence-transformers embedding generation         |
| `services/supabase_client.py` | Vector search and document storage       |
| `services/anthropic_client.py` | Claude API wrapper                        |

### Environment Variables

| Variable            | Description                          |
| ------------------- | ------------------------------------ |
| `SUPABASE_URL`      | Supabase project URL                 |
| `SUPABASE_KEY`      | Supabase anon or service role key    |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude         |

## Frontend (React)

### Responsibilities

- Render a chat interface: message list, input field, send action.
- Call backend `/chat` (and `/health` for connectivity checks).
- Display assistant responses and optional source citations.
- Handle loading and error states.

### Planned Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ChatWindow.tsx
│   │   ├── MessageList.tsx
│   │   └── ChatInput.tsx
│   ├── api/
│   │   └── client.ts          # Fetch wrapper for backend
│   ├── App.tsx
│   └── main.tsx
├── package.json
└── vite.config.ts             # or CRA — TBD at scaffold time
```

### Communication

- Development: frontend on `http://localhost:5173` (typical Vite default), backend on `http://localhost:8000`.
- CORS is configured on the backend to allow the frontend origin.

### UI/UX Design

**LLM Provider Selector**
The application features a dedicated LLM Provider selector directly in the chat interface.
- **Placement**: The provider selection toggle is located immediately below the Skill selection toggle. This spatial grouping places the two primary generation controls (What to generate, and Who generates it) together, improving usability without cluttering the primary message input area.
- **Default Provider**: Ollama (Local). This ensures a zero-friction, free out-of-the-box experience for users running the application locally.
- **Claude Option**: The cloud provider option is explicitly labeled as requiring a "Bring Your Own API Key" (BYOK). This sets clear expectations about cost and access.
- **Session-only Storage**: If a user selects Claude, they are prompted for their Anthropic API key via a modal. To maximize security and user trust, this key is only ever stored in the browser's `sessionStorage`. It is automatically destroyed when the tab closes. It is never sent to the database or written to the backend `.env`.
- **Error Handling**: If a user attempts to send a message using Claude but has not provided an API key (or their session expired), the request is intercepted client-side. The application displays a modal prompting the user to provide their key, preventing unnecessary and failing backend API calls.

## RAG Pipeline

### Ingestion Flow

1. **Load** — Read raw documents (markdown, text, etc.).
2. **Split** — Use `langchain-text-splitters` (e.g., `RecursiveCharacterTextSplitter`) with configurable chunk size and overlap.
3. **Embed** — Generate vectors with `sentence-transformers` (model TBD, e.g., `all-MiniLM-L6-v2`).
4. **Store** — Insert chunks + embeddings + metadata into Supabase `documents` table with a `vector` column (pgvector).

### Query Flow

1. **Embed query** — Same embedding model as ingestion.
2. **Retrieve** — Supabase/pgvector similarity search (top-k chunks).
3. **Augment** — Build a system + user prompt including retrieved context.
4. **Generate** — Send to Anthropic Claude; return answer (and optionally source refs).
5. **Log** — Write query, retrieved chunks, and response metadata to `agent_logs/`.

## Application Flow

![System Overview](docs/images/system-overview.JPEG)

This architecture also reflects the overall user experience. User interactions originate in the frontend, are routed through FastAPI, enriched with transcript context via the RAG pipeline, and rendered back as chat responses or artifacts.
 

### Supabase Schema (Planned)

```sql
-- documents table (illustrative)
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  metadata JSONB,
  embedding VECTOR(384),  -- dimension depends on model
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON documents USING ivfflat (embedding vector_cosine_ops);
```

## Agent Logs

The `agent_logs/` directory stores structured logs (JSON or JSONL) per session or request:

- Timestamp, user query, retrieved chunk IDs, model used, latency, response snippet.
- Used for debugging retrieval quality and evaluating answer faithfulness.
- Not served to end users; optional admin tooling later.

## Security Considerations

- API keys live only in backend `.env`; never exposed to the frontend.
- Supabase Row Level Security (RLS) when multi-user data is introduced.
- Rate limiting on `/chat` in production.
- Sanitize and validate all user input before embedding and LLM calls.

## Deployment (Future)

| Component | Suggested Target        |
| --------- | ----------------------- |
| Frontend  | Vercel / Netlify / S3+CDN |
| Backend   | Railway / Fly.io / Render |
| Database  | Supabase (managed)      |

## Development Workflow

1. Copy `backend/.env.template` to `backend/.env` and fill in keys.
2. `pip install -r backend/requirements.txt`
3. `uvicorn main:app --reload` from `backend/`
4. Scaffold and run React dev server from `frontend/`
5. Verify `GET http://localhost:8000/health` returns `{"status":"ok"}`

## Next Steps

1. Scaffold React frontend (Vite + TypeScript recommended).
2. Implement Supabase schema and ingestion script.
3. Build RAG service and `/chat` endpoint.
4. Wire frontend chat UI to backend.
5. Add structured logging to `agent_logs/`.
