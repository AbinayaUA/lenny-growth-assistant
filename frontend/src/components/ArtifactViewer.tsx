
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { FileText, Copy, Download, Maximize2, Minimize2, X } from 'lucide-react';
import { useToast } from './Toast';

import { ParsedArtifact } from '../utils/parseArtifact';
import { cn } from '../lib/utils';

interface ArtifactViewerProps {
  artifact: ParsedArtifact | null;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onClose?: () => void;
}

export function ArtifactViewer({ artifact, isFullscreen, onToggleFullscreen, onClose }: ArtifactViewerProps) {
  const { toast } = useToast();

  const handleCopy = async () => {
    if (!artifact?.content) return;
    try {
      await navigator.clipboard.writeText(artifact.content);
      toast("Copied to clipboard");
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const handleDownload = () => {
    if (!artifact?.content) return;
    const blob = new Blob([artifact.content], { type: artifact.type === 'html' ? 'text/html' : 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact.title ? `${artifact.title.toLowerCase().replace(/\s+/g, '-')}.${artifact.type}` : `artifact.${artifact.type}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast(`Downloaded as .${artifact.type}`);
  };

  const getHtmlContent = () => {
    if (artifact?.type !== 'html' || !artifact.content) return '';
    const styleInjection = `
      <style>
        @media (prefers-color-scheme: dark) {
          :root { color-scheme: dark; }
          html, body { background-color: #020617; color: #ffffff; }
        }
      </style>
    `;
    if (artifact.content.includes('</head>')) {
      return artifact.content.replace('</head>', `${styleInjection}</head>`);
    }
    return styleInjection + artifact.content;
  };

  if (!artifact) {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center justify-center space-y-4 animate-in fade-in duration-1000">
          <div className="w-24 h-24 rounded-3xl bg-white dark:bg-slate-900 flex items-center justify-center text-slate-300 dark:text-slate-700 shadow-sm border border-slate-100 dark:border-slate-800">
            <FileText className="w-10 h-10" />
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium tracking-wide">
            Your generated HTML or Markdown artifacts will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col h-full w-full bg-white dark:bg-slate-950 overflow-hidden">
      {/* Action Bar */}
      <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-white/90 via-white/80 to-transparent dark:from-slate-950/90 dark:via-slate-950/80 z-10 flex items-start justify-between p-4 pointer-events-none backdrop-blur-[2px]">
        <div className="pointer-events-auto mt-1 ml-2 max-w-[50%]">
          {artifact.title && (
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 bg-white/90 dark:bg-slate-900/90 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800 backdrop-blur-md truncate">
              {artifact.title}
            </h2>
          )}
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/90 dark:bg-slate-900/90 p-1 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 backdrop-blur-md">
          <button
            onClick={handleCopy}
            className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center"
            title="Copy to Clipboard"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handleDownload}
            className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center"
            title="Download Document"
          >
            <Download className="w-4 h-4" />
          </button>
          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
          {onClose && (
            <>
              <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5"></div>
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors flex items-center justify-center"
                title="Close Artifact"
              >
                <X className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto w-full">
        {artifact.type === 'html' ? (
          <iframe 
            srcDoc={getHtmlContent()} 
            className="w-full h-full border-0 bg-white dark:bg-slate-950" 
            sandbox="allow-scripts"
            title={artifact.title || 'Artifact content'}
          />
        ) : (
          <div className="max-w-4xl mx-auto px-10 py-24 flex justify-center">
            <div className={cn(
              "prose prose-base dark:prose-invert max-w-[850px] w-full break-words animate-in fade-in slide-in-from-bottom-4 duration-700",
              "dark:text-white dark:prose-p:text-white dark:prose-headings:text-white dark:prose-li:text-white",
              "dark:prose-strong:text-white dark:prose-blockquote:text-white dark:prose-td:text-white dark:prose-th:text-white",
              "dark:prose-code:text-white dark:prose-a:text-indigo-400 hover:dark:prose-a:text-indigo-300",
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
            )}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
              >
                {artifact.content}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
