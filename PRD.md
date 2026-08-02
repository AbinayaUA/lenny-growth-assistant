# Product Requirements Document: Lenny Growth Assistant

## 1. Executive Summary

### Problem Statement
Users seeking growth strategies, product insights, and actionable advice require a specialized, context-aware assistant. General-purpose LLMs lack grounding in specific, curated knowledge and fail to natively provide structured artifacts (such as HTML components, design documents, or formatted essays) based on that specialized knowledge.

### Product Vision
The Lenny Growth Assistant is a full-stack AI conversational web application designed to help users explore growth strategies and product insights grounded in a curated knowledge base. It provides a natural chat interface with specialized "skills" for generating HTML components, Markdown documents, and structured writing (e.g., Ship30for30 essays) backed by a Retrieval-Augmented Generation (RAG) pipeline. 

## 2. Target Users

- **Product Managers & Growth Leads**: Seeking tactical advice, growth frameworks, and playbooks.
- **Founders & Operators**: Needing rapid prototyping (HTML artifacts) and structured project plans (Markdown artifacts).
- **Content Creators**: Looking to draft essays or newsletters based on curated growth insights.

## 3. Objectives

- Provide a robust conversational interface that generates text, markdown, and interactive HTML artifacts.
- Leverage RAG to ground the AI's responses in specialized content (e.g., podcast transcripts, insights).
- Support dynamic skill routing (Standard QA, HTML Artifact, Markdown Artifact, Ship30for30) based on natural language intent.
- Ensure persistent chat sessions using a robust backend database.

## 4. Functional Requirements

- **Conversational Interface**: Users must be able to send messages and receive responses from the AI.
- **Session Management**: The system must allow users to create new chat sessions, view a list of past sessions, and retrieve message history for a given session.
- **Skill Detection & Routing**: The system must automatically detect user intent from keywords (e.g., "landing page", "markdown", "essay") or allow manual skill selection. It must apply the appropriate system prompt (`HTML_ARTIFACT_PROMPT`, `MARKDOWN_ARTIFACT_PROMPT`, `SHIP30_PROMPT`, `STANDARD_QA_PROMPT`).
- **Conditional RAG Pipeline**: The system must conditionally apply Retrieval-Augmented Generation (RAG) via Supabase pgvector based on the detected skill and query context.
- **Artifact Viewer**: The React frontend must parse responses and render HTML or Markdown artifacts in a resizable, collapsible side panel.
- **LLM Provider Toggle**: Users must be able to switch between multiple LLM providers (Ollama or Claude) before sending a request via a UI toggle. Ollama remains the default provider. Claude uses a Bring Your Own API Key (BYOK) model. Provider selection should not affect skill routing or RAG retrieval.
- **Knowledge Ingestion**: An API endpoint (`/api/ingest`) must be available to process and ingest new documents into the vector store.

## 5. Technical Stack

| Layer          | Technology                                      |
| -------------- | ----------------------------------------------- |
| Frontend       | React (Vite)                                    |
| Backend        | FastAPI + Uvicorn                               |
| Database       | Supabase (Postgres + pgvector)                  |
| Cloud LLM      | Anthropic Claude                                |
| Local LLM      | Qwen2.5 3B (via Ollama)                         |
| Embeddings     | sentence-transformers                           |
| Text Splitting | langchain-text-splitters                        |

## 6. Non-functional Requirements

- **Architecture**: Must strictly follow a three-tier architecture comprising a React/Vite frontend, a FastAPI backend, and a Supabase Postgres/pgvector database.
- **Performance**: The UI, specifically the artifact rendering panel, must be highly responsive and resizable.
- **Reliability**: A `/health` API endpoint must be exposed for system uptime and health monitoring.
- **Observability**: The system must log agent interactions locally to an `agent_logs/` directory for offline debugging and evaluation.
- **Security**: Cross-Origin Resource Sharing (CORS) must be properly configured; all API keys (e.g., Anthropic) must remain server-side.

## 7. User Stories

- As a growth lead, I want to ask a question about retention strategies so that I receive an answer grounded in the curated knowledge base.
- As a founder, I want to request a "pricing page HTML" so that the assistant generates a specialized UI component I can instantly preview in the side panel.
- As a content creator, I want to ask the assistant to "write an essay on growth loops" so that it formats the response using the Ship30for30 framework.
- As a returning user, I want to view my past chat sessions in a sidebar so that I can resume previous contexts and conversations.
- As a user, I want to choose between a local and cloud LLM depending on my needs.
## 8. Success Metrics

- **Retrieval Quality**: High relevance of generated artifacts and standard answers, accurately reflecting the source materials without hallucination.
- **System Latency**: Reasonable time-to-first-token and complete artifact generation (tracked via `latency_ms` in the response metadata).
- **Intent Accuracy**: High success rate of the auto-intent detection routing to the correct system prompt and selectively enabling RAG.

## 9. Constraints

- **Technology Stack**: Must use React, FastAPI, Supabase, and Ollama/Anthropic.
- **Local Fallback limitations**: When local inference (`qwen2.5:3b` via Ollama) is used, generation speed or complex HTML artifact quality may be constrained compared to cloud models.

## 10. Assumptions

- Users have a properly configured Supabase instance with pgvector enabled.
- The `agent_logs` directory has appropriate write permissions for the backend process.
- The target local model is pulled and actively running via the Ollama daemon when local inference is selected.

## 11. Risks

- **Artifact Quality (Local LLM)**: Local models may struggle with complex UI/CSS generation compared to Claude.
- **RAG Context Limits**: Extremely large retrieved contexts might exceed token limits or degrade generation quality.
- **Prompt Injection / Misclassification**: The current intent detection relies on regex/keyword matching, which could lead to misclassified skills (e.g., a user mentioning "html" without explicitly requesting an HTML artifact).

## 12. Future Enhancements

- **Multi-tenant Authentication**: Implementing user accounts and individual billing tiers.
- **Advanced Intent Classification**: Transitioning from regex/keyword-based skill detection to an LLM-based classification routing step.
- **Real-time Collaborative Editing**: Allowing users to edit the knowledge base or the generated code artifacts directly within the application.
- **Mobile-native Application**: Expanding the platform beyond the web SPA to iOS and Android.
