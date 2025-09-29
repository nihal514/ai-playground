'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import { cleanLLMArtifacts } from '../lib/clean';

type Props = {
  model: string;
  text: string;
  status: 'idle' | 'typing' | 'streaming' | 'complete' | 'error';
};

export default function ModelColumn({ model, text, status }: Props) {
  const statusMap: Record<string, { label: string; color: string }> = {
    idle: { label: 'Idle',       color: 'bg-gray-300'  },
    typing:{ label: 'Typing',    color: 'bg-yellow-400'},
    streaming:{ label: 'Live',   color: 'bg-green-500' },
    complete:{ label: 'Done',    color: 'bg-blue-500'  },
    error: { label: 'Error',     color: 'bg-red-500'   },
  };
  const s = statusMap[status] || statusMap['idle'];

  return (
    <div className="border rounded-xl shadow-sm bg-white p-4 relative">
      <h3 className="text-sm font-semibold mb-2">{model}</h3>
      {/* Status badge */}
      <div className={`absolute top-3 right-3 text-[10px] text-white rounded-full px-2 py-0.5 ${s.color}`}>
        {s.label}
      </div>

      <div className="prose prose-sm max-w-none">
        <ReactMarkdown>{cleanLLMArtifacts(text || '')}</ReactMarkdown>
      </div>
    </div>
  );
}
