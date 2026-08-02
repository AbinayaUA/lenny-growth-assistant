from functools import lru_cache

from ollama import Client

from config import OLLAMA_BASE_URL, OLLAMA_MODEL
from prompts import STANDARD_QA_PROMPT


@lru_cache(maxsize=1)
def get_ollama_client() -> Client:
    return Client(host=OLLAMA_BASE_URL)


def generate_answer(
    query: str,
    context_chunks: list[str],
    history: list[dict] | None = None,
    system_prompt: str = STANDARD_QA_PROMPT,
    max_tokens: int = 1024,
) -> str:
    client = get_ollama_client()

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": query}
    ]

    try:
        response = client.chat(
            model=OLLAMA_MODEL,
            messages=messages,
            options={"num_predict": max_tokens},
        )
        return response.message.content
    except Exception as e:
        error_str = str(e).lower()
        if "not found" in error_str or "pull" in error_str:
            return f"Local model '{OLLAMA_MODEL}' is not installed. Run: ollama pull {OLLAMA_MODEL}"
        return f"<reply>Ollama API Error: {str(e)}</reply>"
