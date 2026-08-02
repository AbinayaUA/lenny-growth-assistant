import { X, Server, Layers, Cpu, Database, Network } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ArchitectureModal({ isOpen, onClose }: ArchitectureModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isOpen) setMounted(true);
  }, [isOpen]);

  if (!isOpen && !mounted) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 transition-all duration-300 ${isOpen ? 'bg-slate-900/40 backdrop-blur-sm opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div 
        className={`bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 transition-all duration-300 ${isOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'}`}
        onTransitionEnd={() => {
          if (!isOpen) setMounted(false);
        }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-indigo-500" />
            <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">Application Architecture</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[70vh]">
          <div className="space-y-6">
            
            <section>
              <div className="flex items-center gap-2 mb-2">
                <Network className="w-4 h-4 text-emerald-500" />
                <h3 className="font-medium text-sm text-slate-800 dark:text-slate-200">Intent Router</h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed pl-6">
                The application features an intelligent Intent Router that inspects your prompt and the active skill. It decides whether to execute a full RAG retrieval pipeline or bypass it to generate UI artifacts with lower latency.
              </p>
            </section>

            <section>
              <div className="flex items-center gap-2 mb-2">
                <Layers className="w-4 h-4 text-blue-500" />
                <h3 className="font-medium text-sm text-slate-800 dark:text-slate-200">Agentic Skills</h3>
              </div>
              <ul className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed pl-6 space-y-2">
                <li><strong className="text-slate-700 dark:text-slate-300 font-medium">Standard Q&A:</strong> Uses conversation history and podcast transcripts to answer growth questions.</li>
                <li><strong className="text-slate-700 dark:text-slate-300 font-medium">Ship30for30:</strong> Enforces a strict copywriting structure grounded in retrieved podcast insights.</li>
                <li><strong className="text-slate-700 dark:text-slate-300 font-medium">Artifacts (HTML/MD):</strong> Bypasses vector retrieval by default to rapidly generate responsive UIs or structural markdown docs.</li>
              </ul>
            </section>

            <section>
              <div className="flex items-center gap-2 mb-2">
                <Database className="w-4 h-4 text-purple-500" />
                <h3 className="font-medium text-sm text-slate-800 dark:text-slate-200">RAG Flow & Memory</h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed pl-6">
                Supabase serves as both the conversation memory layer and the vector database. The last 10 messages are loaded seamlessly into the LLM context to maintain short-term memory across all skills.
              </p>
            </section>

            <section>
              <div className="flex items-center gap-2 mb-2">
                <Cpu className="w-4 h-4 text-amber-500" />
                <h3 className="font-medium text-sm text-slate-800 dark:text-slate-200">Ollama & Claude Switching</h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed pl-6">
                The architecture is provider-agnostic. It seamlessly swaps between local Ollama inference and cloud Anthropic models depending on backend configuration.
              </p>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}
