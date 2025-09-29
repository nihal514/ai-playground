'use client';

import React, { useEffect, useState } from 'react';

type Resp = {
  model: string;
  latencyMs?: number;
  tokensInputEst?: number;
  tokensOutputEst?: number;
  costUSD?: number;
};
type Session = {
  id: string;
  prompt: string;
  models: string[];
  createdAt: number;
  responses: Resp[];
};

export default function History({ backend }: { backend: string }) {
  const [items, setItems] = useState<Session[]>([]);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${backend}/session`);
        const all: Session[] = await res.json();
        setItems(all.slice(0, 10)); // show latest 10
      } catch (e) {
        // no-op
      }
    })();
  }, [backend]);

  function prettyModel(m: string) {
    const i = m.indexOf(':');
    return i >= 0 ? m.slice(i + 1) : m;
  }

  return (
    <div className="bg-white border rounded-xl shadow-sm">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full text-left px-4 py-3 font-semibold"
      >
        History {open ? '▼' : '►'}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          {items.length === 0 && (
            <div className="text-sm text-gray-500">No past sessions yet.</div>
          )}
          {items.map(sess => (
            <div key={sess.id} className="border rounded-lg p-3">
              <div className="text-xs text-gray-500">
                {new Date(sess.createdAt).toLocaleString()}
              </div>
              <div className="mt-1 text-sm">
                <span className="font-medium">Prompt:</span>{' '}
                <span className="text-gray-700">{sess.prompt}</span>
              </div>
              <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                {sess.responses.map(r => (
                  <div key={r.model} className="bg-gray-50 rounded-md p-2">
                    <div className="text-sm font-medium">{prettyModel(r.model)}</div>
                    <div className="text-xs text-gray-600 flex flex-wrap gap-3">
                      {typeof r.latencyMs === 'number' && (
                        <span>⏱ {(r.latencyMs / 1000).toFixed(2)}s</span>
                      )}
                      {typeof r.tokensInputEst === 'number' && (
                        <span>🔤 in≈{r.tokensInputEst}</span>
                      )}
                      {typeof r.tokensOutputEst === 'number' && (
                        <span>🔤 out≈{r.tokensOutputEst}</span>
                      )}
                      {typeof r.costUSD === 'number' && (
                        <span>💰 ${r.costUSD.toFixed(4)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
