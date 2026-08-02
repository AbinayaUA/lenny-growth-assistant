from functools import lru_cache

import anthropic

from config import ANTHROPIC_API_KEY, ANTHROPIC_MODEL
from prompts import STANDARD_QA_PROMPT


@lru_cache(maxsize=32)
def get_anthropic_client(api_key: str | None = None) -> anthropic.Anthropic:
    key = api_key or ANTHROPIC_API_KEY
    if not key:
        raise ValueError("ANTHROPIC_API_KEY is not configured and no API key was provided")
    return anthropic.Anthropic(api_key=key)


def generate_answer(
    query: str,
    context_chunks: list[str],
    history: list[dict] | None = None,
    system_prompt: str = STANDARD_QA_PROMPT,
    max_tokens: int = 1024,
    api_key: str | None = None,
) -> str:
    client = get_anthropic_client(api_key)

    messages = [{"role": "user", "content": query}]

    try:
        response = client.messages.create(
            model=ANTHROPIC_MODEL,
            max_tokens=max_tokens,
            system=system_prompt,
            messages=messages,
        )
        return response.content[0].text
    except anthropic.APIStatusError as e:
        return f"<reply>Anthropic API Error: {e.message}</reply>"
    except Exception as e:
        return f"<reply>Internal LLM Error: {str(e)}</reply>"
