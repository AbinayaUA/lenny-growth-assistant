import { useState, useRef, useEffect } from 'react';
import { ChatSidebar } from './components/ChatSidebar';
import { ArtifactViewer } from './components/ArtifactViewer';
import { Message, Skill, LlmProvider } from './types';
import { parseArtifact, ParsedArtifact } from './utils/parseArtifact';
import { cn } from './lib/utils';
import { ToastProvider, useToast } from './components/Toast';
import { ArchitectureModal } from './components/ArchitectureModal';
import { Panel, PanelGroup, PanelResizeHandle, ImperativePanelHandle } from 'react-resizable-panels';
import { ApiKeyModal } from './components/ApiKeyModal';

function ChatApp() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [currentArtifact, setCurrentArtifact] = useState<ParsedArtifact | null>(null);
  const [isArtifactVisible, setIsArtifactVisible] = useState(false);
  const [activeSkill, setActiveSkill] = useState<Skill>('auto');
  const [llmProvider, setLlmProvider] = useState<LlmProvider>('ollama');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [chatTitle, setChatTitle] = useState("Lenny Growth");
  const { toast } = useToast();

  const chatPanelRef = useRef<ImperativePanelHandle>(null);
  const artifactPanelRef = useRef<ImperativePanelHandle>(null);

  useEffect(() => {
    const panel = artifactPanelRef.current;
    if (!panel) return;
    if (currentArtifact && isArtifactVisible) {
      if (panel.isCollapsed()) panel.expand();
    } else {
      if (!panel.isCollapsed()) panel.collapse();
    }
  }, [currentArtifact, isArtifactVisible]);

  useEffect(() => {
    if (!currentArtifact || !isArtifactVisible) return;
    if (isFullscreen) {
      chatPanelRef.current?.resize(0);
      artifactPanelRef.current?.resize(100);
    } else {
      chatPanelRef.current?.resize(35);
      artifactPanelRef.current?.resize(65);
    }
  }, [isFullscreen, currentArtifact, isArtifactVisible]);

  const handleSendMessage = async (content: string) => {
    if (messages.length === 0) {
      const words = content.split(' ').slice(0, 5).join(' ');
      setChatTitle(words.length > 0 ? `${words}...` : 'New Chat');
    }

    if (llmProvider === 'anthropic' && !sessionStorage.getItem('anthropicApiKey')) {
      setIsApiModalOpen(true);
      return;
    }

    const newUserMsg: Message = { id: Date.now().toString(), role: 'user', content };
    setMessages(prev => [...prev, newUserMsg]);
    setIsTyping(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: content,
          skill: activeSkill,
          llm_provider: llmProvider,
          api_key: llmProvider === 'anthropic' ? sessionStorage.getItem('anthropicApiKey') : undefined,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch response');
      }

      const data = await response.json();
      let parseResult = parseArtifact(data.reply);
      
      if (!parseResult.artifact && (data.skill === 'Ship30for30' || data.skill === 'HTML Artifact' || data.skill === 'Markdown Artifact' || data.skill === 'artifact') && data.reply && data.reply.length > 400) {
        parseResult.artifact = {
            type: 'markdown',
            title: 'Generated Content',
            content: data.reply
        };
        parseResult.cleanText = "Here is your generated content.";
      }
      
      let artifactLabel = "Artifact";
      if (data.skill === 'Ship30for30') {
        artifactLabel = "Ship30 Article";
      } else if (parseResult.artifact?.type === 'html' || data.skill === 'HTML Artifact') {
        artifactLabel = "HTML Artifact";
      } else {
        artifactLabel = "Markdown Artifact";
      }

      if (parseResult.artifact) {
        parseResult.cleanText = `${artifactLabel} Generated`;
      }
      
      const newAiMsg: Message = { 
        id: (Date.now() + 1).toString(), 
        role: 'assistant', 
        content: parseResult.cleanText,
        metadata: {
          model: data.model,
          skill: data.skill,
          latency_ms: data.latency_ms,
          transcript_retrieval_enabled: data.transcript_retrieval_enabled,
          num_sources: data.sources?.length || 0
        }
      };
      setMessages(prev => [...prev, newAiMsg]);
      
      if (parseResult.artifact) {
        setCurrentArtifact(parseResult.artifact);
        setIsArtifactVisible(true);
        toast(`${artifactLabel} Generated`);
      } else if (data.artifact) {
        setCurrentArtifact({ type: 'markdown', content: data.artifact });
        setIsArtifactVisible(true);
        toast(`${artifactLabel} Generated`);
      }
    } catch (error) {
      console.error(error);
      const errorMsg: Message = { 
        id: (Date.now() + 1).toString(), 
        role: 'assistant', 
        content: "I encountered an error processing your request. Please try again." 
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-900 overflow-hidden font-sans">
      <PanelGroup direction="horizontal" className="h-full w-full">
        <Panel 
          ref={chatPanelRef}
          id="chat-panel"
          order={1}
          defaultSize={100}
          minSize={0}
          className="flex justify-center bg-slate-900"
        >
          <div className={cn("h-full transition-all duration-300 w-full", (!currentArtifact || !isArtifactVisible) ? "max-w-[800px]" : "max-w-full")}>
            <ChatSidebar 
              messages={messages}
              isTyping={isTyping}
              activeSkill={activeSkill}
              chatTitle={chatTitle}
              llmProvider={llmProvider}
              onSendMessage={handleSendMessage}
              onSkillChange={setActiveSkill}
              onLlmProviderChange={(provider) => {
                setLlmProvider(provider);
                if (provider === 'anthropic' && !sessionStorage.getItem('anthropicApiKey')) {
                  setIsApiModalOpen(true);
                }
              }}
              onOpenModal={() => setIsModalOpen(true)}
              hasHiddenArtifact={currentArtifact !== null && !isArtifactVisible}
              onShowArtifact={() => setIsArtifactVisible(true)}
            />
          </div>
        </Panel>

        <PanelResizeHandle className={cn(
          "w-1.5 hover:w-2 bg-slate-800 hover:bg-indigo-500/50 active:bg-indigo-500 transition-all z-40 cursor-col-resize",
          (!currentArtifact || !isArtifactVisible || isFullscreen) && "hidden"
        )} />

        <Panel 
          ref={artifactPanelRef}
          id="artifact-panel"
          order={2}
          defaultSize={0}
          minSize={0}
          collapsible
          collapsedSize={0}
          className={cn(
            "h-full shadow-[-4px_0_24px_rgba(0,0,0,0.05)] z-20 overflow-hidden bg-white dark:bg-slate-950",
            isFullscreen ? "rounded-none" : "rounded-l-2xl"
          )}
        >
          {currentArtifact && (
            <ArtifactViewer 
              artifact={currentArtifact} 
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
              onClose={() => setIsArtifactVisible(false)}
            />
          )}
        </Panel>
      </PanelGroup>

      <ArchitectureModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      <ApiKeyModal 
        isOpen={isApiModalOpen} 
        onClose={() => setIsApiModalOpen(false)} 
        onSave={(key) => {
          sessionStorage.setItem('anthropicApiKey', key);
          setIsApiModalOpen(false);
          toast('API Key saved for this session');
        }} 
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ChatApp />
    </ToastProvider>
  );
}
