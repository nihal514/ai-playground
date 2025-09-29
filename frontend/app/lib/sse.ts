export type BackendEvent = {
  type: 'status' | 'token' | 'done' | 'error';
  model: string;
  data?: string;
  error?: string;
};

type SSEOpts = {
  onEvent: (e: BackendEvent) => void;
  onOpen?: () => void;
  onError?: (err: any) => void;
  maxRetries?: number;
  backoffMs?: number;
  jitter?: boolean;
};

export function connectSSE(url: string, opts: SSEOpts) {
  let es: EventSource | undefined;
  let closed = false;
  let tries = 0;
  const maxRetries = opts.maxRetries ?? 5;
  const base = opts.backoffMs ?? 500;
  const jitter = opts.jitter ?? true;

  const open = () => {
    if (closed) return;
    es = new EventSource(url);

    es.onopen = () => {
      tries = 0;
      opts.onOpen?.();
    };

    es.onmessage = (ev) => {
      try {
        const evt: BackendEvent = JSON.parse(ev.data);
        opts.onEvent(evt);
      } catch {
        // ignore malformed
      }
    };

    es.onerror = (err) => {
      es?.close();
      if (closed) return;
      tries++;
      if (tries > maxRetries) {
        opts.onError?.(new Error('SSE: max retries exceeded'));
        return;
      }
      const wait = Math.min(10000, base * Math.pow(2, tries - 1));
      const delay = jitter ? Math.round(wait * (0.7 + Math.random() * 0.6)) : wait;
      setTimeout(open, delay);
    };
  };

  open();

  return {
    close() { closed = true; es?.close(); }
  };
}
