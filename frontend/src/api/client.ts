import type { ChatResponse } from "../types";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail || "Request failed");
  }

  return response.json();
}

export function checkHealth(): Promise<{ status: string }> {
  return request("/health");
}

export function sendChatMessage(
  message: string,
  sessionId?: string | null,
  skill?: string | null,
  llmProvider?: string | null,
  apiKey?: string | null,
): Promise<ChatResponse> {
  return request("/chat", {
    method: "POST",
    body: JSON.stringify({ 
      message, 
      session_id: sessionId,
      skill,
      llm_provider: llmProvider,
      api_key: apiKey
    }),
  });
}
