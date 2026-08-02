# Lenny Growth Assistant - Development Log

This document serves as an engineering journal summarizing the major decisions, architectural pivots, and critical bug fixes made during the development of the Lenny Growth Assistant.

## 1. RAG Ingestion Strategy

*   **Initial approach**: We began with standard LangChain chunking (`RecursiveCharacterTextSplitter`) without deep semantic or contextual awareness.
*   **Problems encountered**: Podcast transcripts were frequently cutting off mid-sentence or mid-speaker. Additionally, if the same file was ingested multiple times during testing, it flooded the database with duplicate chunks.
*   **Chunking experiments**: We experimented with varying chunk sizes (from 500 to 2000 characters) to find the right balance between LLM context windows and retrieval precision.
*   **Speaker-aware chunking**: To solve the context cut-offs, we enriched the chunks with metadata. Every chunk stored in the database now inherently tracks its source `Episode`, `Speaker`, and `Timestamp`. 
*   **Accumulation strategy**: We structured the ingestion logic to calculate `total_chunks` and `chunk_index` per document, allowing the retrieval pipeline to potentially stitch sequential chunks back together.
*   **Final chunk size and overlap decisions**: We settled on a standardized `CHUNK_SIZE` and `CHUNK_OVERLAP` (defined in config) that perfectly accommodates local LLM limitations.
*   **Final ingestion strategy**: Raw text is split via `RecursiveCharacterTextSplitter`, embedded locally using `sentence-transformers`, and pushed to Supabase `pgvector` alongside the enriched JSONB metadata.

## 2. Retrieval Strategy

*   **Embedding model selection**: We chose `all-MiniLM-L6-v2` (via `sentence-transformers`) because it provides an optimal balance of embedding quality and execution speed on CPU-only or local environments.
*   **Vector search implementation**: Implemented in Supabase using the `pgvector` extension. We created an `ivfflat` index and a custom PostgreSQL RPC function (`match_documents`) to perform fast cosine similarity searches.
*   **Deduplication**: Vector search results are strictly deduplicated by content in the backend (`rag.py`). This prevents identical transcript content from passing to the LLM and bloating the prompt.
*   **Context construction**: Retrieved chunks are explicitly formatted into structured context blocks before prompt injection (e.g., `[Source 1 | Episode: "..." | Speaker: "..."] "..."`). For the Ship30for30 skill, retrieved text is further compressed into bullet points to maximize context density.
*   **Retrieval optimizations**: We introduced dynamic context limiting (top 3 chunks and last 6 messages for Standard mode). We also added an in-memory `RAG_CACHE` using a `(session_id, query, skill)` tuple to prevent redundant DB hits on identical queries. Finally, we built a token trimming loop that gracefully drops the lowest-ranked chunks if the estimated tokens exceed `MAX_PROMPT_TOKENS` (default 3000).
*   **Final retrieval pipeline**: Query → Local Embedding → Cache Check → Supabase Vector Search → Content Deduplication → Token Trimming → Prompt Assembly.

## 3. Agent Routing

*   **Initial routing approach**: Intent detection (keyword matching) was originally hard-coupled to the default chat mode. 
*   **Problems encountered**: This caused severe ambiguity. If a user asked a generic question like "how does HTML work?", the system would falsely trigger the HTML Artifact generator instead of providing a standard textual answer.
*   **Introduction of Auto mode**: We introduced a distinct "Auto" mode to clearly separate automatic intent detection from the explicit "Standard" Q&A mode. The backend regex classifier now only runs if the requested skill is `"auto"`.
*   **Manual skill overrides**: By providing explicit UI toggles (Standard, Ship30for30, HTML Artifact, Markdown Artifact), a user can completely bypass the keyword classifier. Selecting a skill locks the LLM into that exact system prompt format.
*   **Final routing logic**: The `POST /api/chat` endpoint inspects the skill parameter. If Auto, it evaluates `html_keywords`, `markdown_keywords`, and `ship30_keywords` to dynamically assign the prompt and RAG status. Otherwise, it strictly honors the user's manual override.

## 4. UI/UX Evolution

*   **Initial interface**: The app started as a standard, single-column chat interface similar to early ChatGPT.
*   **Claude-style artifact workspace**: We pivoted to a dual-pane workspace to support the generation of rich code and essays. 
*   **Resizable/collapsible panels**: Using `react-resizable-panels`, we implemented a drag-to-resize boundary. The right-hand Artifact Viewer completely collapses when no artifact is present, keeping the interface clean.
*   **Auto skill selection**: We added a dedicated "Auto" toggle in the sidebar with a helpful hint ("Auto mode lets AI choose the best response format"). We also introduced a "Determining intent..." thinking state.
*   **Major UX improvements**: 
    - **Architecture Modal**: A clean overlay explaining the system's Intent Router and RAG flow.
    - **Artifact Toolbar**: Added actions to Copy, Download (as `.html` or `.md`), and Fullscreen the generated artifact.
    - **Smart Chat Titles**: The sidebar automatically generates a dynamic title from the first 5 words of a new chat.
    - **Toast Notifications**: Added subtle success feedback for user actions.

## 5. Major Bugs & Fixes

### Duplicate Chunk Generation
*   **Problem**: Repeated or highly similar queries returned duplicate context chunks from Supabase, bloating context windows and slowing down CPU generation.
*   **Investigation**: Log analysis revealed that overlapping chunks from the same paragraph were returning near-identical cosine scores.
*   **Solution**: Implemented a `deduplicate_chunks()` function in `rag.py` that utilizes a `set` to track and discard duplicate textual content before token estimation.
*   **Outcome**: Massively improved LLM generation speed and prompt token efficiency.

### HTML Artifact Rendering
*   **Problem**: Local LLMs (like Qwen2.5) sometimes failed to wrap generated HTML/CSS in the proper `<artifact>` XML tags, causing the frontend to render raw code in the chat UI.
*   **Investigation**: The frontend `parseArtifact` utility relied exclusively on detecting standard markdown code blocks or XML tags in the raw string.
*   **Solution**: Implemented a "Robust Fallback". The frontend parser now explicitly checks the backend's resolved skill (`data.skill`). If the backend confirms it was an HTML Artifact request, the frontend forcefully wraps the response in an artifact object.
*   **Outcome**: Flawless, consistent rendering of HTML UI components even when the local model hallucinates the formatting constraints.

### Artifact Parsing (Ship30 Essays)
*   **Problem**: Ship30for30 long-form essays were appearing in the narrow chat window instead of the wide reading panel.
*   **Investigation**: Long-form text without code blocks wasn't triggering the artifact state.
*   **Solution**: Expanded the fallback parser. If the skill is `Ship30for30` and the text length exceeds 400 characters, it is automatically parsed as a `Markdown Artifact` with the title "Generated Content".
*   **Outcome**: Essays now render cleanly in the wide, typographic prose view of the side panel.

### Routing Improvements
*   **Problem**: Users felt a lack of control when Auto-routing misclassified their queries (e.g., mentioning "newsletter" triggering an essay when they just wanted advice).
*   **Investigation**: Keyword regex was overly aggressive and couldn't be disabled.
*   **Solution**: Decoupled Auto mode from the Standard mode. Standard mode is now a dedicated, safe Q&A channel that strictly ignores keyword triggers.
*   **Outcome**: Highly predictable routing. Users trust the Auto mode for rapid generation but can easily fall back to Standard mode for precise questioning.

### UI Improvements (RAG Transparency)
*   **Problem**: Users (and developers) couldn't tell if the RAG pipeline was actually finding relevant podcast transcripts or just using baseline LLM knowledge.
*   **Investigation**: The backend logged timings to `agent_logs/`, but it was completely invisible to the end user.
*   **Solution**: Added a "Response Details" UI overlay directly in the chat. It exposes *Performance Timings* (Context Load, Vector Search, LLM Generation) and *Prompt Diagnostics* (Cache Hits, Unique Chunks, Token limits).
*   **Outcome**: Complete transparency into vector search performance and token usage, drastically improving developer trust and debugging speed.

## 6. LLM Provider Toggle

*   **Initial backend capability**: The backend `llm_factory.py` already contained the foundational logic to instantiate either `anthropic_client.py` or `ollama_client.py`, controlled primarily via an `.env` variable.
*   **Discovery**: We discovered that the backend routing and RAG pipelines were completely decoupled from the specific LLM implementation. The API route already accepted an optional `llm_provider` field in the request payload.
*   **Decision to expose provider selection**: We decided to expose this capability directly in the frontend UI to give users a choice between high-quality cloud generation and privacy-first local generation, without requiring them to restart the backend or edit configuration files.
*   **Implementation**: We added an LLM Provider toggle directly below the Skill selector in the chat sidebar. We updated the frontend `api/client.ts` and React state to pass the selected `llm_provider` (`ollama` or `anthropic`) with every chat request.
*   **BYOK workflow and security**: To support cloud models securely, we implemented a Bring Your Own Key (BYOK) flow. We made a strict security decision to avoid persisting the API key in the database or backend `.env` file. Instead, when a user selects Claude, they are prompted via a modal to enter their Anthropic key. This key is stored exclusively in the browser's `sessionStorage` and passed dynamically in the API payload. The backend intercepts this dynamic key and routes it only to the Anthropic client for generation.
*   **Final outcome and benefits**: Users can seamlessly flip between free local inference and high-powered cloud inference mid-conversation. The architecture remains clean as provider routing is isolated within the `llm_factory.py`, meaning RAG, skill routing, and intent detection remain completely agnostic of the underlying model.
