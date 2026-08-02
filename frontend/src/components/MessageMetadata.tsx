import { useState } from 'react';
import { Info, ChevronDown, ChevronUp, Database, BrainCircuit, Clock, Zap, CheckCircle2 } from 'lucide-react';
import { MessageMetadata as MetadataType } from '../types';

interface MessageMetadataProps {
  metadata?: MetadataType;
}

export function MessageMetadata({ metadata }: MessageMetadataProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!metadata) return null;

  const getReasoning = () => {
    if (metadata.skill === 'artifact' && !metadata.transcript_retrieval_enabled) {
      return "No transcript retrieval was required for this response. The system used recent conversation history to optimize generation speed for this artifact.";
    }
    if (metadata.transcript_retrieval_enabled) {
      return "Transcript retrieval was enabled to ground the response in Lenny's Podcast and prevent hallucinations. The context was extracted and passed to the LLM.";
    }
    return "Standard generation based on available context.";
  };

  return (
    <div className="mt-3">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 py-1.5 rounded-md"
      >
        <Info className="w-3.5 h-3.5" />
        <span className="font-medium">Response Details</span>
        {isOpen ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
      </button>

      {isOpen && (
        <div className="mt-2 p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm animate-in slide-in-from-top-2 fade-in duration-200">
          <div className="flex flex-wrap gap-2 mb-4">
            <Badge icon={<BrainCircuit className="w-3.5 h-3.5" />} label="Model" value={metadata.model || 'Unknown'} />
            <Badge icon={<Zap className="w-3.5 h-3.5" />} label="Skill" value={metadata.skill || 'Standard'} />
            <Badge 
              icon={<Database className="w-3.5 h-3.5" />} 
              label="RAG" 
              value={metadata.transcript_retrieval_enabled ? `Enabled (${metadata.num_sources} sources)` : 'Disabled'} 
              active={metadata.transcript_retrieval_enabled}
            />
            <Badge icon={<Clock className="w-3.5 h-3.5" />} label="Latency" value={metadata.latency_ms ? `${(metadata.latency_ms / 1000).toFixed(2)}s` : 'Unknown'} />
          </div>

          {(metadata.timings || metadata.diagnostics) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {metadata.timings && Object.keys(metadata.timings).length > 0 && (
                <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/80">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 border-b border-slate-200 dark:border-slate-800 pb-1">Performance Timings</h4>
                  <ul className="space-y-1">
                    {Object.entries(metadata.timings).map(([key, val]) => (
                      <li key={key} className="flex justify-between text-[11px]">
                        <span className="text-slate-500">{key}:</span>
                        <span className="text-slate-700 dark:text-slate-300 font-mono font-medium">{val as string}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {metadata.diagnostics && Object.keys(metadata.diagnostics).length > 0 && (
                <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/80">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 border-b border-slate-200 dark:border-slate-800 pb-1">Prompt Diagnostics</h4>
                  <ul className="space-y-1">
                    {Object.entries(metadata.diagnostics).map(([key, val]) => (
                      <li key={key} className="flex justify-between text-[11px]">
                        <span className="text-slate-500">{key}:</span>
                        <span className="text-slate-700 dark:text-slate-300 font-mono font-medium">{val as number}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2 mb-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">About this Response</h4>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-6">
              {getReasoning()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Badge({ icon, label, value, active }: { icon: React.ReactNode; label: string; value: string; active?: boolean | null }) {
  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs shadow-sm transition-colors ${active === true ? 'bg-indigo-50/50 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-800/50' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'}`}>
      <span className={active === true ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}>{icon}</span>
      <span className="text-slate-500 font-medium">{label}:</span>
      <span className="text-slate-700 dark:text-slate-300 font-semibold">{value}</span>
    </div>
  );
}
