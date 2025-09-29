'use client';

import React, { useRef, useState, useEffect } from 'react';
import ModelColumn from './components/ModelColumn';
import { connectSSE, type BackendEvent } from './lib/sse';
import { fetchWithRetry } from './lib/net';
import { appendDelta } from './lib/merge';

type ColumnStatus = 'idle' | 'typing' | 'streaming' | 'complete' | 'error';
interface ModelState { text: string; status: ColumnStatus; startedAt?: number; completedAt?: number; }

type Resp = {
  model: string; content: string; startedAt: number; completedAt?: number;
  latencyMs?: number; tokensInputEst?: number; tokensOutputEst?: number; costUSD?: number; error?: string;
};
type Session = { id: string; prompt: string; models: string[]; createdAt: number; responses: Resp[]; };

export default function Page() {
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';

  const [prompt, setPrompt] = useState(''); 
  const [busy, setBusy] = useState(false);
  const [modelList, setModelList] = useState<string[]>([]);
  const [states, setStates] = useState<Record<string, ModelState>>({});
  const [history, setHistory] = useState<Session[]>([]);
  const [metrics, setMetrics] = useState<Record<string, Resp>>({});

  const esRef = useRef<{ close: () => void } | undefined>();
  const remainingRef = useRef<number>(0);

  const pretty = (modelId: string) => {
    const i = modelId.indexOf(':');
    return i >= 0 ? modelId.slice(i + 1) : modelId;
  };

  async function refreshHistory() {
    try {
      const res = await fetchWithRetry(`${backend}/session`);
      const list: Session[] = await res.json();
      setHistory(list.slice(0, 20));
    } catch { /* ignore */ }
  }
  useEffect(() => { refreshHistory(); }, []);

  async function start() {
    if (!prompt.trim()) return;
    setBusy(true);
    setStates({}); setModelList([]); setMetrics({});
    remainingRef.current = 0;

    try {
      const res = await fetchWithRetry(`${backend}/session/start`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }),
      });
      const { id } = await res.json();

      const sessRes = await fetchWithRetry(`${backend}/session/${id}`);
      const sess: Session = await sessRes.json();
      const list = Array.isArray(sess.models) ? sess.models : [];
      setModelList(list);

      const init: Record<string, ModelState> = {};
      for (const m of list) init[m] = { text: '', status: 'typing', startedAt: Date.now() };
      setStates(init);
      remainingRef.current = list.length;

      esRef.current?.close();
      esRef.current = connectSSE(`${backend}/session/${id}/stream`, {
        onEvent: (evt) => onEvent(evt, id),
        onError: (err) => console.warn('SSE error', err),
      });
    } catch (err: any) {
      console.error(err);
      alert(err?.message || 'Failed to start session');
      setBusy(false);
    }
  }

  function onEvent(evt: BackendEvent, sessionId?: string) {
    setStates(prev => {
      const copy = { ...prev };
      const s: ModelState = copy[evt.model] || { text: '', status: 'idle' };

      if (evt.type === 'status') {
        s.status = evt.data === 'typing' ? 'typing' : 'streaming';
        if (!s.startedAt) s.startedAt = Date.now();
      } else if (evt.type === 'token') {
        s.status = 'streaming';
        s.text = appendDelta(s.text || '', evt.data || '');
      } else if (evt.type === 'done') {
        s.status = 'complete'; s.completedAt = Date.now();
      } else if (evt.type === 'error') {
        s.status = 'error';
        s.text = (s.text || '') + `\n\n**Error:** ${evt.error}`;
      }
      copy[evt.model] = s;
      return copy;
    });

    if (evt.type === 'done' || evt.type === 'error') {
      remainingRef.current = Math.max(0, remainingRef.current - 1);
      if (remainingRef.current === 0) {
        esRef.current?.close(); esRef.current = undefined;
        setBusy(false);

        if (sessionId) {
          fetchWithRetry(`${backend}/session/${sessionId}`)
            .then(r => r.json())
            .then((s: Session) => {
              const map: Record<string, Resp> = {};
              for (const r of s.responses) map[r.model] = r;
              setMetrics(map);
              refreshHistory();
            })
            .catch(() => {});
        }
      }
    }
  }

  async function loadSession(id: string) {
    try {
      const res = await fetchWithRetry(`${backend}/session/${id}`);
      const sess: Session = await res.json();

      setPrompt(sess.prompt);
      setModelList(sess.models);

      const restored: Record<string, ModelState> = {};
      for (const r of sess.responses) {
        restored[r.model] = {
          text: r.content || '',
          status: r.error ? 'error' : 'complete',
          startedAt: r.startedAt, completedAt: r.completedAt,
        };
      }
      setStates(restored);

      const map: Record<string, Resp> = {};
      for (const r of sess.responses) map[r.model] = r;
      setMetrics(map);

      setBusy(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {  }
  }

  async function deleteSession(id: string) {
    if (!window.confirm('Delete this history item? This cannot be undone.')) return;
    try {
      const res = await fetchWithRetry(`${backend}/session/${id}`, { method: 'DELETE' });
      await res.json();
      await refreshHistory();
    } catch { alert('Could not delete this item.'); }
  }

  async function clearHistory() {
    if (!window.confirm('Clear ALL history? This cannot be undone.')) return;
    try {
      const res = await fetchWithRetry(`${backend}/session`, { method: 'DELETE' });
      await res.json();
      await refreshHistory();
    } catch { alert('Could not clear history.'); }
  }

  const totals = (() => {
    let latencyAvgSec = 0, latencyCount = 0, inTok = 0, outTok = 0, cost = 0;
    for (const m of modelList) {
      const r = metrics[m];
      if (!r) continue;
      if (typeof r.latencyMs === 'number') { latencyAvgSec += r.latencyMs / 1000; latencyCount++; }
      if (typeof r.tokensInputEst === 'number') inTok += r.tokensInputEst;
      if (typeof r.tokensOutputEst === 'number') outTok += r.tokensOutputEst;
      if (typeof r.costUSD === 'number') cost += r.costUSD;
    }
    return {
      avgLatencySec: latencyCount ? latencyAvgSec / latencyCount : undefined,
      inTok, outTok, cost,
    };
  })();

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <header><h1 className="text-2xl font-bold">AI Model Playground</h1></header>

      <div className="bg-white border rounded-xl shadow-sm p-4 space-y-3">
        <label className="block text-sm font-medium">Prompt</label>
        <textarea
          className="w-full border rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-blue-400"
          rows={4} value={prompt} onChange={e => setPrompt(e.target.value)}
          placeholder="Type your prompt here..."
        />
        <div className="flex gap-3 items-center">
          <button onClick={start} disabled={busy}
            className="px-4 py-2 rounded-md bg-blue-600 text-white disabled:opacity-50">
            {busy ? 'Running…' : 'Run'}
          </button>
          {modelList.some(m => (states[m]?.status === 'error')) && (
            <span className="text-sm text-red-600">Some models failed. You can adjust your prompt or run again.</span>
          )}
        </div>
      </div>

      <div className="bg-white border rounded-xl shadow-sm p-4 space-y-3">
        <h2 className="text-lg font-semibold">Performance & Cost</h2>
        {modelList.length === 0 ? (
          <div className="text-sm text-gray-500">Run a prompt to see metrics.</div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {modelList.map(m => {
                const r = metrics[m]; const status = states[m]?.status;
                return (
                  <div key={m} className="border rounded-lg p-3 bg-gray-50">
                    <div className="font-medium">{pretty(m)}</div>
                    <div className="text-xs text-gray-700 mt-1 flex flex-wrap gap-4">
                      <span>⏱ {typeof r?.latencyMs === 'number' ? (r.latencyMs/1000).toFixed(2)+'s'
                        : (status === 'complete' || status === 'error' ? '—' : '…')}</span>
                      <span>🔤 in≈{r?.tokensInputEst ?? (status === 'complete' || status === 'error' ? '—' : '…')}</span>
                      <span>🔤 out≈{r?.tokensOutputEst ?? (status === 'complete' || status === 'error' ? '—' : '…')}</span>
                      <span>💰 {typeof r?.costUSD === 'number' ? `$${r.costUSD.toFixed(4)}`
                        : (status === 'complete' || status === 'error' ? '—' : '…')}</span>
                    </div>
                    {r?.error && <div className="text-xs text-red-600 mt-1">Error: {r.error}</div>}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 text-sm text-gray-700">
              <span className="font-medium">Summary:</span>{' '}
              {totals.avgLatencySec !== undefined && <>Avg ⏱ {totals.avgLatencySec.toFixed(2)}s · </>}
              🔤 in≈{totals.inTok} · 🔤 out≈{totals.outTok} · 💰 ${totals.cost.toFixed(4)}
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {modelList.map(m => (
          <ModelColumn
            key={m} model={pretty(m)}
            text={states[m]?.text || ''} status={states[m]?.status || 'idle'}
          />
        ))}
      </div>

      <div className="bg-white border rounded-xl shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">History</h2>
          <div className="flex gap-2">
            <button onClick={refreshHistory} className="text-sm px-3 py-1 rounded-md border hover:bg-gray-50">Refresh</button>
            <button onClick={clearHistory} className="text-sm px-3 py-1 rounded-md border text-red-600 hover:bg-red-50">Clear all history</button>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="text-sm text-gray-500">No past sessions yet.</div>
        ) : (
          <ul className="space-y-3">
            {history.map(s => (
              <li key={s.id} className="border rounded-lg p-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-gray-500">{new Date(s.createdAt).toLocaleString()}</div>
                    <div className="mt-1 text-sm">
                      <span className="font-medium">Prompt:</span>{' '}
                      <span className="text-gray-700">{s.prompt}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => loadSession(s.id)} className="text-sm px-3 py-1 rounded-md border hover:bg-gray-50">Load</button>
                    <button onClick={() => deleteSession(s.id)} className="text-sm px-3 py-1 rounded-md border text-red-600 hover:bg-red-50">Delete</button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                  {s.responses.map(r => (
                    <div key={r.model} className="bg-gray-50 rounded-md p-2 text-xs text-gray-700">
                      <div className="font-medium">{pretty(r.model)}</div>
                      <div className="flex flex-wrap gap-3 mt-1">
                        {typeof r.latencyMs === 'number' && <span>⏱ {(r.latencyMs/1000).toFixed(2)}s</span>}
                        {typeof r.tokensInputEst === 'number' && <span>🔤 in≈{r.tokensInputEst}</span>}
                        {typeof r.tokensOutputEst === 'number' && <span>🔤 out≈{r.tokensOutputEst}</span>}
                        {typeof r.costUSD === 'number' && <span>💰 ${r.costUSD.toFixed(4)}</span>}
                        {r.error && <span className="text-red-600">Error</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
