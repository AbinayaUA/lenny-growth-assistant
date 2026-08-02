import time
import uuid
import re
from langchain_text_splitters import RecursiveCharacterTextSplitter

from config import CHUNK_OVERLAP, CHUNK_SIZE, ENABLE_PROFILING, MAX_PROMPT_TOKENS, TOP_K_RESULTS
from models.schemas import ChatResponse, IngestResponse, SourceChunk
from services.agent_logger import log_interaction
from services.embed import embed_texts
from services.llm_factory import generate_llm_answer
from services.supabase_client import (
    insert_document,
    get_session_messages,
    save_message,
)

RAG_CACHE: dict[tuple[str, str, str], list[dict]] = {}


def split_text(content: str) -> list[str]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        length_function=len,
    )
    return splitter.split_text(content)


def ingest_document(content: str, metadata: dict | None = None) -> IngestResponse:
    chunks = split_text(content)
    embeddings = embed_texts(chunks)

    for i, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
        chunk_metadata = {**(metadata or {}), "chunk_index": i, "total_chunks": len(chunks)}
        insert_document(chunk, embedding, chunk_metadata)

    return IngestResponse(
        chunks_created=len(chunks),
        message=f"Successfully ingested {len(chunks)} chunk(s).",
    )


def estimate_tokens(history: list[dict], chunks: list[str]) -> int:
    text_length = sum(len(msg["content"]) for msg in history if msg.get("content"))
    text_length += sum(len(chunk) for chunk in chunks)
    return text_length // 4


def deduplicate_chunks(retrieved: list[dict]) -> list[dict]:
    unique_contents = set()
    deduped = []
    for doc in retrieved:
        content = doc.get("content", "").strip()
        if content and content not in unique_contents:
            unique_contents.add(content)
            deduped.append(doc)
    return deduped

def compress_to_bullets(text: str) -> str:
    sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+', text) if len(s.strip()) > 15]
    return "\n".join(f"- {s}" for s in sentences)


def build_context(
    session_id: str | None,
    include_rag: bool,
    message: str,
    skill: str | None,
    timings: dict,
) -> tuple[list[dict], list[str], list[dict], dict]:
    history: list[dict] = []
    diagnostics = {}
    
    t_context_start = time.perf_counter()
    if session_id:
        past_messages = get_session_messages(session_id)
        normalized_skill = skill.lower() if skill else "standard"
        history_limit = 6 if normalized_skill in ("standard", "ship30for30") else 10
        
        raw_history = []
        ignored_acknowledgements = {"html artifact generated", "markdown artifact generated", "here is your generated content"}
        seen_messages = set()
        
        for msg in reversed(past_messages):
            if msg.get("role") not in ("user", "assistant") or not msg.get("content"):
                continue
                
            content = msg["content"].strip()
            content_lower = content.lower()
            
            if msg["role"] == "assistant" and any(ack in content_lower for ack in ignored_acknowledgements):
                continue
                
            if content not in seen_messages:
                seen_messages.add(content)
                raw_history.append({"role": msg["role"], "content": content})
                
        raw_history.reverse()
        history = raw_history[-history_limit:] if len(raw_history) > history_limit else raw_history
    timings["Context Load"] = (time.perf_counter() - t_context_start) * 1000

    diagnostics["Conversation Messages Used"] = len(history)

    retrieved = []
    context_chunks = []
    
    cache_key = (session_id or "global", message.strip().lower(), skill or "standard")
    
    if include_rag:
        if cache_key in RAG_CACHE:
            t_cache_start = time.perf_counter()
            retrieved = RAG_CACHE[cache_key].copy()
            
            if skill and skill.lower() == "ship30for30":
                context_chunks = [
                    f'[Source {i+1} | Episode: "{doc.get("metadata", {}).get("episode", "Unknown")}" | Speaker: "{doc.get("metadata", {}).get("speaker", "Unknown")}" | Timestamp: "{doc.get("metadata", {}).get("timestamp", "Unknown")}"]\n"{compress_to_bullets(doc["content"])}"'
                    for i, doc in enumerate(retrieved)
                ]
            else:
                context_chunks = [
                    f'[Source {i+1} | Episode: "{doc.get("metadata", {}).get("episode", "Unknown")}" | Speaker: "{doc.get("metadata", {}).get("speaker", "Unknown")}" | Timestamp: "{doc.get("metadata", {}).get("timestamp", "Unknown")}"]\n"{doc["content"]}"'
                    for i, doc in enumerate(retrieved)
                ]
                
            while context_chunks and estimate_tokens(history, context_chunks) > MAX_PROMPT_TOKENS:
                retrieved.pop()
                context_chunks.pop()
                
            timings["Cache Retrieval"] = (time.perf_counter() - t_cache_start) * 1000
            diagnostics["Cache Hit"] = True
            diagnostics["Unique Chunks"] = len(retrieved)
        else:
            from services.embed import embed_text
            from services.supabase_client import get_supabase_client
            
            t_embed_start = time.perf_counter()
            query_embedding = embed_text(message)
            timings["Embedding"] = (time.perf_counter() - t_embed_start) * 1000
            
            t_search_start = time.perf_counter()
            client = get_supabase_client()
            top_k = 3 if not skill or skill.lower() == "standard" else TOP_K_RESULTS
            
            # Fetch extra to account for duplicates, then deduplicate
            fetch_k = top_k + 5
            response = client.rpc(
                "match_documents",
                {"query_embedding": query_embedding, "match_count": fetch_k},
            ).execute()
            raw_retrieved = response.data or []
            timings["Vector Search"] = (time.perf_counter() - t_search_start) * 1000
            
            diagnostics["Retrieved Chunks"] = len(raw_retrieved)
            
            t_dedup_start = time.perf_counter()
            deduped_retrieved = deduplicate_chunks(raw_retrieved)
            retrieved = deduped_retrieved[:top_k]
            
            if len(RAG_CACHE) > 100:
                RAG_CACHE.clear()
            RAG_CACHE[cache_key] = retrieved.copy()
            
            if skill and skill.lower() == "ship30for30":
                context_chunks = [
                    f'[Source {i+1} | Episode: "{doc.get("metadata", {}).get("episode", "Unknown")}" | Speaker: "{doc.get("metadata", {}).get("speaker", "Unknown")}" | Timestamp: "{doc.get("metadata", {}).get("timestamp", "Unknown")}"]\n"{compress_to_bullets(doc["content"])}"'
                    for i, doc in enumerate(retrieved)
                ]
            else:
                context_chunks = [
                    f'[Source {i+1} | Episode: "{doc.get("metadata", {}).get("episode", "Unknown")}" | Speaker: "{doc.get("metadata", {}).get("speaker", "Unknown")}" | Timestamp: "{doc.get("metadata", {}).get("timestamp", "Unknown")}"]\n"{doc["content"]}"'
                    for i, doc in enumerate(retrieved)
                ]
            
            # Trim chunks if estimated tokens exceed MAX_PROMPT_TOKENS
            while context_chunks and estimate_tokens(history, context_chunks) > MAX_PROMPT_TOKENS:
                retrieved.pop()
                context_chunks.pop()
                
            timings["Deduplication"] = (time.perf_counter() - t_dedup_start) * 1000
            diagnostics["Cache Hit"] = False
            diagnostics["Unique Chunks"] = len(retrieved)
        
    diagnostics["Estimated Prompt Tokens"] = estimate_tokens(history, context_chunks)
    diagnostics["Estimated Context Size"] = sum(len(msg["content"]) for msg in history) + sum(len(chunk) for chunk in context_chunks)
        
    return history, context_chunks, retrieved, diagnostics


def run_rag_query(
    message: str,
    session_id: str | None = None,
    llm_provider: str | None = None,
    system_prompt: str | None = None,
    skill: str | None = None,
    include_rag: bool = True,
    api_key: str | None = None,
) -> ChatResponse:
    start_total = time.perf_counter()
    log_session_id = session_id or uuid.uuid4().hex
    timings = {}

    max_tokens = 2500 if skill and skill.lower() == "ship30for30" else (4096 if skill and "artifact" in skill.lower() else 1024)

    history, context_chunks, retrieved, diagnostics = build_context(session_id, include_rag, message, skill, timings)

    t_prompt_build_start = time.perf_counter()
    
    history_str = ""
    for msg in history:
        history_str += f"{msg['role'].capitalize()}: {msg['content']}\n\n"
        
    context_str = "\n\n".join(context_chunks) if context_chunks else "No relevant context found."
    
    if system_prompt:
        system_prompt = system_prompt.replace("{{RETRIEVED_CONTEXT}}", context_str.strip())
        system_prompt = system_prompt.replace("{{CHAT_HISTORY}}", history_str.strip() or "No previous conversation.")
        system_prompt = system_prompt.replace("{{USER_QUESTION}}", message.strip())

    timings["Prompt Build"] = (time.perf_counter() - t_prompt_build_start) * 1000
    
    t_llm_start = time.perf_counter()
    answer, model_name, provider = generate_llm_answer(
        query=message,
        context_chunks=[],
        llm_provider=llm_provider,
        history=[],
        system_prompt=system_prompt,
        max_tokens=max_tokens,
        api_key=api_key,
    )
    timings["LLM Generation"] = (time.perf_counter() - t_llm_start) * 1000

    reply = answer
    artifact = None

    sources = [
        SourceChunk(
            id=str(doc.get("id", "")),
            content=doc.get("content", ""),
            metadata=doc.get("metadata"),
            similarity=doc.get("similarity"),
        )
        for doc in retrieved
    ]

    timings["Total Request"] = (time.perf_counter() - start_total) * 1000
    
    if not ENABLE_PROFILING:
        timings = {}
        diagnostics = {}
    else:
        for k in timings:
            timings[k] = f"{timings[k]:.1f} ms" if timings[k] < 1000 else f"{timings[k]/1000:.2f} s"

    if session_id:
        save_message(session_id, "user", message)
        save_message(
            session_id,
            "assistant",
            answer,
            metadata={
                "model": f"{provider}:{model_name}",
                "skill": skill,
                "sources": [source.model_dump() for source in sources],
                "timings": timings,
                "diagnostics": diagnostics,
            },
        )

    latency_ms = (time.perf_counter() - start_total) * 1000
    log_interaction(
        query=message,
        answer=answer,
        retrieved_chunks=retrieved,
        latency_ms=latency_ms,
        session_id=log_session_id,
        model=f"{provider}:{model_name}",
    )

    return ChatResponse(
        reply=reply, 
        artifact=artifact, 
        sources=sources, 
        session_id=session_id,
        model=f"{provider}:{model_name}",
        skill=skill,
        latency_ms=latency_ms,
        transcript_retrieval_enabled=include_rag,
        timings=timings,
        diagnostics=diagnostics,
    )
