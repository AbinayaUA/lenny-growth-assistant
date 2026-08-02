import { useEffect, useRef } from "react";
import type { Message } from "../types";

interface MessageListProps {
  messages: Message[];
  loading: boolean;
}

export default function MessageList({ messages, loading }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  if (messages.length === 0 && !loading) {
    return (
      <div className="message-list empty">
        <div className="empty-state">
          <h2>Ask me anything about growth</h2>
          <p>
            Get actionable product and growth advice grounded in Lenny&apos;s knowledge base.
          </p>
          <div className="suggestions">
            <span>Try asking:</span>
            <ul>
              <li>How do I find product-market fit?</li>
              <li>What metrics should I track early on?</li>
              <li>How do I build a growth loop?</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="message-list">
      {messages.map((message) => (
        <div key={message.id} className={`message message-${message.role}`}>
          <div className="message-avatar">
            {message.role === "user" ? "You" : "L"}
          </div>
          <div className="message-body">
            <p>{message.content}</p>
            {message.sources && message.sources.length > 0 && (
              <details className="sources">
                <summary>{message.sources.length} source(s) referenced</summary>
                <ul>
                  {message.sources.map((source) => (
                    <li key={source.id}>
                      <span className="source-similarity">
                        {source.similarity != null
                          ? `${(source.similarity * 100).toFixed(0)}% match`
                          : "Retrieved"}
                      </span>
                      <p>{source.content.slice(0, 200)}...</p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
      ))}

      {loading && (
        <div className="message message-assistant">
          <div className="message-avatar">L</div>
          <div className="message-body">
            <div className="typing-indicator">
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
