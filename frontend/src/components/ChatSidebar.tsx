import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Send, Sparkles, Loader2, MessageSquare, HelpCircle, Layout } from 'lucide-react';
import { cn } from '../lib/utils';
import { Message, Skill, LlmProvider } from '../types';
import { ThinkingStatus } from './ThinkingStatus';
import { MessageMetadata } from './MessageMetadata';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';

interface ChatSidebarProps {
  messages: Message[];
  isTyping: boolean;
  activeSkill: Skill;
  chatTitle: string;
  hasHiddenArtifact?: boolean;
  llmProvider: LlmProvider;
  onSendMessage: (content: string) => void;
  onSkillChange: (skill: Skill) => void;
  onLlmProviderChange: (provider: LlmProvider) => void;
  onOpenModal: () => void;
  onShowArtifact?: () => void;
}

const SUGGESTED_PROMPTS = [
  "How can I improve my landing page conversion rate?",
  "Write a 30-day growth strategy for my SaaS.",
  "What are the best acquisition channels for a B2B startup?"
];

export function ChatSidebar({
  messages,
  isTyping,
  activeSkill,
  chatTitle,
  hasHiddenArtifact,
  llmProvider,
  onSendMessage,
  onSkillChange,
  onLlmProviderChange,
  onOpenModal,
  onShowArtifact
}: ChatSidebarProps) {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isTyping) return;
    
    onSendMessage(trimmed);
    setInputValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  };

  return (
    <div className="flex flex-col h-full w-full border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-hidden shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2.5 overflow-hidden pr-2">
          <div className="shrink-0 w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/20">
            <Sparkles className="w-4 h-4" />
          </div>
          <h1 className="font-semibold text-slate-900 dark:text-slate-100 tracking-tight truncate">{chatTitle}</h1>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {hasHiddenArtifact && (
            <button
              onClick={onShowArtifact}
              className="px-3 py-1.5 flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-lg transition-colors border border-indigo-100 dark:border-indigo-800/50"
              title="Show Artifact Workspace"
            >
              <Layout className="w-4 h-4" />
              <span>Preview</span>
            </button>
          )}
          <button 
            onClick={onOpenModal}
            className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-all flex-shrink-0"
            title="Application Architecture"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 ? (
          <div className="flex flex-col h-full justify-center items-center text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="w-16 h-16 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-2 shadow-sm border border-indigo-200/50 dark:border-indigo-800/50">
              <MessageSquare className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-200 tracking-tight">How can I help you grow?</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-[280px] leading-relaxed">
                Ask me about growth strategies, acquisition channels, or product-led growth.
              </p>
            </div>
            
            <div className="w-full space-y-2.5 mt-8">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => onSendMessage(prompt)}
                  className="w-full text-left p-3.5 text-[13px] font-medium bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-200 text-slate-600 dark:text-slate-300"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 pb-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex flex-col max-w-[85%] animate-in fade-in slide-in-from-bottom-2 duration-300",
                  message.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <div
                  className={cn(
                    "px-5 py-4 rounded-3xl text-[16px] leading-[1.8]",
                    message.role === 'user'
                      ? "bg-indigo-600 text-white rounded-br-sm shadow-md shadow-indigo-600/10 whitespace-pre-wrap"
                      : [
                          "bg-white dark:bg-slate-800 rounded-bl-sm border border-slate-200 dark:border-slate-700 shadow-sm",
                          message.metadata?.skill === 'ship30for30' ? "text-slate-800 dark:text-white dark:prose-p:text-white dark:prose-headings:text-white dark:prose-li:text-white dark:prose-strong:text-white" : "text-slate-800 dark:text-slate-200",
                          "prose prose-base dark:prose-invert max-w-[850px] break-words",
                          "prose-p:leading-[1.8] prose-p:mb-6",
                          "prose-h1:text-3xl prose-h1:font-extrabold prose-h1:mt-10 prose-h1:mb-6",
                          "prose-h2:text-2xl prose-h2:font-bold prose-h2:mt-8 prose-h2:mb-4",
                          "prose-h3:text-xl prose-h3:font-semibold prose-h3:mt-6 prose-h3:mb-3",
                          "prose-strong:font-bold",
                          "prose-ul:list-disc prose-ol:list-decimal prose-li:my-2 prose-ul:pl-6 prose-ol:pl-6",
                          "prose-blockquote:border-l-4 prose-blockquote:border-indigo-500 prose-blockquote:bg-indigo-50/50 dark:prose-blockquote:bg-indigo-900/20",
                          "prose-blockquote:py-3 prose-blockquote:px-5 prose-blockquote:rounded-r-xl prose-blockquote:not-italic prose-blockquote:my-6",
                          "prose-table:w-full prose-table:my-6 prose-th:bg-slate-100 dark:prose-th:bg-slate-800 prose-th:p-3 prose-td:p-3 prose-td:border-b dark:prose-td:border-slate-800",
                          "prose-code:bg-slate-100 dark:prose-code:bg-slate-800 prose-code:px-1.5 prose-code:py-0.5",
                          "prose-code:rounded-md prose-code:font-medium prose-code:text-indigo-600 dark:prose-code:text-indigo-400",
                          "prose-code:before:content-none prose-code:after:content-none",
                          "prose-pre:bg-slate-900 dark:prose-pre:bg-slate-950 prose-pre:border prose-pre:border-slate-800",
                          "prose-pre:rounded-xl prose-pre:shadow-sm prose-pre:my-6",
                          "prose-img:rounded-2xl prose-img:shadow-xl prose-img:my-8"
                        ].join(" ")
                  )}
                >
                  {message.role === 'assistant' ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeRaw]}
                      components={{
                        a: ({ node, ...props }) => {
                          const text = String(props.children);
                          if (text.includes('-')) {
                            const parts = text.split('-').map(s => s.trim());
                            if (parts.length >= 2) {
                              const speaker = parts[0];
                              const timestamp = parts.find(p => p.match(/\d+:\d+/)) || parts[1];
                              const title = parts.filter(p => p !== speaker && p !== timestamp).join(' - ');
                              
                              return (
                                <a href={props.href} target="_blank" rel="noopener noreferrer" className="block my-3 no-underline">
                                  <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{speaker}</span>
                                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 shrink-0">{timestamp}</span>
                                      </div>
                                      {title && <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-medium">{title}</div>}
                                    </div>
                                  </div>
                                </a>
                              );
                            }
                          }
                          return <a {...props} target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 underline underline-offset-2 font-medium">{props.children}</a>;
                        }
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  ) : (
                    message.content
                  )}
                </div>
                {message.role === 'assistant' && message.metadata && (
                  <MessageMetadata metadata={message.metadata} />
                )}
              </div>
            ))}
            
            {isTyping && (
              <ThinkingStatus activeSkill={activeSkill} />
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 z-10">
        <div className="flex items-center gap-4 mb-3 px-1">
          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider w-14">Skill</span>
          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-slate-900 rounded-lg p-0.5 border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => onSkillChange('auto')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                activeSkill === 'auto' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Auto
            </button>
            <button
              onClick={() => onSkillChange('standard')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                activeSkill === 'standard' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Standard
            </button>
            <button
              onClick={() => onSkillChange('ship30for30')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                activeSkill === 'ship30for30' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Ship30for30
            </button>
            <button
              onClick={() => onSkillChange('artifact')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                activeSkill === 'artifact' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Artifact
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 mb-3 px-1">
          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider w-14">LLM</span>
          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-slate-900 rounded-lg p-0.5 border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => onLlmProviderChange('ollama')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                llmProvider === 'ollama' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Local (Free)
            </button>
            <button
              onClick={() => onLlmProviderChange('anthropic')}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-md transition-all duration-200",
                llmProvider === 'anthropic' 
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700" 
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              )}
            >
              Cloud (Requires Your Own API Key)
            </button>
          </div>
        </div>

        {activeSkill === 'auto' && (
          <div className="px-1 mb-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            Auto mode lets AI choose the best response format.
          </div>
        )}

        <div className="relative flex items-end gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus-within:border-indigo-500/50 dark:focus-within:border-indigo-500/50 focus-within:ring-4 focus-within:ring-indigo-500/10 rounded-2xl p-2 transition-all duration-200">
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="Ask about growth..."
            className="w-full max-h-[150px] min-h-[44px] bg-transparent resize-none outline-none py-2.5 px-3 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            rows={1}
            disabled={isTyping}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isTyping}
            className="mb-1 mr-1 p-2 h-10 w-10 flex items-center justify-center shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600 text-white transition-all duration-200 shadow-sm disabled:shadow-none"
          >
            {isTyping ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
