from functools import lru_cache

from supabase import Client, create_client

from config import SUPABASE_KEY, SUPABASE_URL, TOP_K_RESULTS
from services.embed import embed_text


@lru_cache(maxsize=1)
def get_supabase_client() -> Client:
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY must be configured")
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def search_similar_documents(query: str, top_k: int | None = None) -> list[dict]:
    client = get_supabase_client()
    match_count = top_k or TOP_K_RESULTS
    query_embedding = embed_text(query)

    response = client.rpc(
        "match_documents",
        {"query_embedding": query_embedding, "match_count": match_count},
    ).execute()

    return response.data or []


def insert_document(content: str, embedding: list[float], metadata: dict | None = None) -> dict:
    client = get_supabase_client()
    row = {
        "content": content,
        "embedding": embedding,
        "metadata": metadata or {},
    }
    response = client.table("documents").insert(row).execute()
    return response.data[0] if response.data else row


def create_session(title: str = "New Conversation") -> dict:
    client = get_supabase_client()
    response = (
        client.table("chat_sessions")
        .insert({"title": title})
        .execute()
    )
    if not response.data:
        raise ValueError("Failed to create chat session")
    return response.data[0]


def get_sessions() -> list:
    client = get_supabase_client()
    response = (
        client.table("chat_sessions")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )
    return response.data or []


def get_session_messages(session_id: str) -> list:
    client = get_supabase_client()
    response = (
        client.table("chat_messages")
        .select("*")
        .eq("session_id", session_id)
        .order("created_at", desc=False)
        .execute()
    )
    return response.data or []


def save_message(
    session_id: str,
    role: str,
    content: str,
    metadata: dict | None = None,
) -> dict:
    client = get_supabase_client()
    row = {
        "session_id": session_id,
        "role": role,
        "content": content,
        "metadata": metadata or {},
    }
    response = client.table("chat_messages").insert(row).execute()
    if not response.data:
        raise ValueError("Failed to save chat message")
    return response.data[0]

