import { useCallback, useRef, useState } from "react";
import { sendChatMessage } from "../api/client";
import type { Message } from "../types";
import ChatInput from "./ChatInput";
import MessageList from "./MessageList";

interface ChatWindowProps {
  disabled?: boolean;
}

export default function ChatWindow({ disabled = false }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const handleSend = useCallback(
    async (text: string) => {
      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
      };

      setMessages((prev) => [...prev, userMessage]);
      setLoading(true);
      setError(null);

      try {
        const response = await sendChatMessage(text, sessionIdRef.current);
        sessionIdRef.current = response.session_id ?? sessionIdRef.current;

        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.reply,
          sources: response.sources,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return (
    <div className="chat-window">
      <MessageList messages={messages} loading={loading} />

      {error && <div className="error-banner">{error}</div>}

      <ChatInput onSend={handleSend} disabled={disabled || loading} />
    </div>
  );
}
