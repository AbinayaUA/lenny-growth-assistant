export interface SourceChunk {
  id: string;
  content: string;
  metadata?: Record<string, unknown> | null;
  similarity?: number | null;
}

export interface ChatResponse {
  reply: string;
  artifact?: string;
  sources: SourceChunk[];
  session_id?: string | null;
  model?: string | null;
  skill?: string | null;
  latency_ms?: number | null;
  transcript_retrieval_enabled?: boolean | null;
  timings?: Record<string, number | string> | null;
  diagnostics?: Record<string, number | string> | null;
}

export interface MessageMetadata {
  model?: string;
  skill?: string;
  latency_ms?: number;
  transcript_retrieval_enabled?: boolean;
  num_sources?: number;
  timings?: Record<string, number | string>;
  diagnostics?: Record<string, number | string>;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceChunk[];
  metadata?: MessageMetadata;
}

export type Skill = 'auto' | 'standard' | 'ship30for30' | 'artifact';

export type LlmProvider = 'ollama' | 'anthropic';
