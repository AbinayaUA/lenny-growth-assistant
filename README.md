# Lenny Growth Assistant

## Project Overview
The Lenny Growth Assistant is a full-stack, AI-powered conversational web application. It empowers users to explore growth strategies, product insights, and actionable advice grounded in a curated knowledge base (e.g., podcast transcripts, playbooks). The assistant supports dynamic routing to specialized skills, capable of generating rich interactive HTML interfaces, formatted Markdown documents, and structured essays based on source context.

## Features
- **Conversational Interface**: A seamless chat UI for querying the growth knowledge base.
- **Retrieval-Augmented Generation (RAG)**: Leverages Supabase and `pgvector` to ground AI responses in actual source materials, reducing hallucinations.
- **LLM Provider Toggle**: Switch seamlessly between local and cloud LLMs directly from the UI.
- **Local Inference**: Free and private inference using Ollama.
- **Cloud Inference (BYOK)**: High-quality inference using Claude (Bring Your Own API Key).
- **Session-based API Key Handling**: Your API key is safely stored in browser memory (`sessionStorage`) and cleared when you close the tab.
- **Existing Auto Skill Routing**: Automatically detects intent to route requests to specific skills (e.g., Standard QA, Ship30for30).
- **Artifact Generation**: A custom side-panel natively renders generated HTML code and Markdown documents.
- **Agent Observability**: Asynchronous local logging of agent interactions, including retrieval latency, prompt context, and token usage for offline evaluation.

## Bring Your Own Key (BYOK) Workflow
Users can select between the **Local (Ollama)** model or the **Cloud (Anthropic)** model directly in the Chat UI. 
- **Ollama (Default)**: Runs fully locally. No API key required.
- **Anthropic (Cloud)**: Requires an API key. To ensure security without requiring backend persistence, the application prompts you for your Anthropic API key on first use. This key is stored safely in your browser's `sessionStorage` and automatically cleared when the tab is closed. The key is securely passed to the backend on each generation request.

## Architecture Overview
The system follows a modular architecture:
- **Frontend** → Sends request to backend (includes selected provider and optional API key).
- **FastAPI** → Receives the request and initiates the pipeline.
- **Agent Router** → Detects user intent and assigns the appropriate generation skill.
- **RAG** → Embeds the query and fetches relevant context chunks from Supabase.
- **LLM Factory** → Routes the prompt, context, and dynamic API key to the correct client.
- **Ollama / Claude** → The selected provider executes the generation and returns the response.

![System Overview](docs/images/system-overview.JPEG)

## Installation

### Prerequisites
- Node.js (v18+)
- Python 3.10+
- A Supabase account

**LLM Setup**:
- **Ollama** works out of the box for local inference (requires Ollama to be installed locally).
- **Claude** requires the user to provide their own Anthropic API key in the UI.

### 1. Clone the repository
```bash
git clone <repository-url>
cd lenny-growth-assistant
```

### 2. Install Backend Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

## Environment Variables
In the `backend` directory, copy `.env.template` to `.env` and fill in your values. Do not commit your `.env` file.

```env
# Supabase Configuration
SUPABASE_URL="YOUR_SUPABASE_URL"
SUPABASE_KEY="YOUR_SUPABASE_SERVICE_ROLE_KEY"

# LLM Provider (anthropic or ollama)
LLM_PROVIDER="anthropic"

# Cloud Model Setup
ANTHROPIC_API_KEY="YOUR_ANTHROPIC_API_KEY"
ANTHROPIC_MODEL="claude-3-5-sonnet-20240620"

# Local Model Setup
OLLAMA_BASE_URL="http://127.0.0.1:11434"
OLLAMA_MODEL="qwen2.5:3b"

# RAG & Embeddings
EMBEDDING_MODEL="all-MiniLM-L6-v2"
```

## Running Backend
From the `backend` directory, start the FastAPI server:
```bash
uvicorn main:app --reload
```
The backend will be available at `http://localhost:8000`. You can verify it's running via `http://localhost:8000/health`.

## Running Frontend
From the `frontend` directory, start the Vite development server:
```bash
npm run dev
```
The frontend will be available at `http://localhost:5173`.

## Ollama Setup (Local LLM)
If you prefer running the assistant entirely locally:
1. Install [Ollama](https://ollama.com/).
2. Pull the required model:
   ```bash
   ollama pull qwen2.5:3b
   ```
3. Set `LLM_PROVIDER=ollama` in your backend `.env` file.

## Supabase Setup
1. Create a new project in [Supabase](https://supabase.com).
2. Enable the `pgvector` extension in the Database settings.
3. Run the SQL schema to create the required tables (`documents`, `chat_sessions`, `chat_messages`). 
4. Use the `/api/ingest` endpoint to populate the vector store with your text content.

## Folder Structure
```text
lenny-growth-assistant/
├── backend/
│   ├── main.py              # FastAPI entry point
│   ├── routes/              # API endpoints (/chat, /ingest)
│   ├── services/            # RAG, LLM factories, Embeddings, Supabase clients
│   ├── prompts.py           # System prompts for skills
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # ChatSidebar, ArtifactViewer
│   │   └── App.tsx          # Main React Application
│   └── package.json
├── agent_logs/              # Local JSON logs for evaluation
├── docs/                    # Images and extended documentation
└── README.md
```

## Skills Overview
The assistant utilizes specialized prompts and parameters depending on the active skill:
- **Auto**: Automatically detects user intent based on keywords and routes to the appropriate skill below.
- **Standard**: General Q&A with RAG enabled to answer growth-related queries.
- **Ship30for30**: Formats insights into structured, easy-to-read essays using the Ship30 framework. Increases context retrieval.
- **HTML Artifact**: Generates interactive, styled HTML/CSS components (like landing pages or dashboards). Conditionally uses RAG if specific keywords are detected.
- **Markdown Artifact**: Generates structured Markdown documents like PRDs, READMEs, or project plans.

## Screenshots

### Chat Interface & Artifact Viewer
![Chat Interface](docs/images/chat-interface.JPEG)


## Troubleshooting

- **Ollama Connection Error**: Ensure the Ollama daemon is running (`ollama serve`) and the model is pulled (`ollama pull qwen2.5:3b`). Check if `OLLAMA_BASE_URL` is correct.
- **Supabase vector type error**: Make sure the `pgvector` extension is enabled in your Supabase project before creating the `documents` table.
- **CORS Issues**: If the frontend cannot communicate with the backend, verify that `http://localhost:5173` is included in the CORS origins configured in `backend/config.py`.
