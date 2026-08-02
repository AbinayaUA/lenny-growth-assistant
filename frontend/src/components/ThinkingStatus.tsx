import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Skill } from '../types';

interface ThinkingStatusProps {
  activeSkill: Skill;
}

const STATUS_STEPS = {
  auto: [
    "Determining intent...",
    "Retrieving conversation...",
    "Searching podcast knowledge...",
    "Generating response..."
  ],
  standard: [
    "Retrieving conversation...",
    "Searching podcast knowledge...",
    "Generating response..."
  ],
  ship30for30: [
    "Retrieving conversation...",
    "Searching podcast knowledge...",
    "Writing Ship30 essay...",
    "Formatting artifact..."
  ],
  artifact: [
    "Retrieving conversation...",
    "Analyzing artifact intent...",
    "Generating artifact...",
    "Rendering preview..."
  ]
};

export function ThinkingStatus({ activeSkill }: ThinkingStatusProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const steps = STATUS_STEPS[activeSkill] || STATUS_STEPS.standard;

  useEffect(() => {
    const interval = setInterval(() => {
      setStepIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 1500);
    
    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="flex mr-auto max-w-[85%] animate-in fade-in duration-300">
      <div className="px-5 py-3.5 rounded-2xl rounded-bl-sm bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-3">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
        <span className="text-[13px] text-slate-500 font-medium tracking-wide">
          {steps[stepIndex]}
        </span>
      </div>
    </div>
  );
}
