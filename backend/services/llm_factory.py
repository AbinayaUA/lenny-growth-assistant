from collections.abc import Callable

from config import ANTHROPIC_MODEL, LLM_PROVIDER, OLLAMA_MODEL

SUPPORTED_LLM_PROVIDERS = ("anthropic", "ollama")


def get_llm_generator(
    llm_provider: str | None = None,
) -> tuple[Callable[..., str], str, str]:
    """Return (generate_fn, model_name, provider) for the selected LLM backend."""
    provider = (llm_provider or LLM_PROVIDER).strip().lower()

    if provider == "anthropic":
        from services.anthropic_client import generate_answer

        return generate_answer, ANTHROPIC_MODEL, provider

    if provider == "ollama":
        from services.ollama_client import generate_answer

        return generate_answer, OLLAMA_MODEL, provider

    raise ValueError(
        f"Unsupported llm_provider '{provider}'. "
        f"Supported values: {', '.join(SUPPORTED_LLM_PROVIDERS)}"
    )


def generate_llm_answer(
    query: str,
    context_chunks: list[str],
    llm_provider: str | None = None,
    history: list[dict] | None = None,
    system_prompt: str | None = None,
    max_tokens: int = 1024,
    api_key: str | None = None,
) -> tuple[str, str, str]:
    """Dynamically routes the generation request to the proper LLM provider and returns (answer, model_name, provider)."""
    generate_fn, model_name, provider_name = get_llm_generator(llm_provider)

    kwargs = {
        "query": query,
        "context_chunks": context_chunks,
        "history": history,
        "max_tokens": max_tokens,
    }
    if system_prompt:
        kwargs["system_prompt"] = system_prompt
    
    if provider_name == "anthropic" and api_key:
        kwargs["api_key"] = api_key

    answer = generate_fn(**kwargs)
    return answer, model_name, provider_name
