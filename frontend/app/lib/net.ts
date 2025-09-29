export async function fetchWithRetry(input: RequestInfo | URL, init?: RequestInit, attempts = 3, baseDelay = 400): Promise<Response> {
  let last: any;
  for (let i = 1; i <= attempts; i++) {
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(input, { ...init, signal: ctrl.signal });
      clearTimeout(to);
      if (res.ok) return res;

      if ((res.status === 429 || (res.status >= 500 && res.status <= 599)) && i < attempts) {
        let delay = Math.min(8000, baseDelay * Math.pow(2, i - 1));
        const ra = res.headers.get('retry-after');
        if (ra) {
          const raMs = Number(ra) * 1000;
          if (!Number.isNaN(raMs) && raMs > 0) delay = Math.max(delay, raMs);
        }
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      const txt = await res.text().catch(() => '');
      throw new Error(`${res.status} ${res.statusText}${txt ? ' — ' + txt : ''}`);
    } catch (e: any) {
      last = e;
      if (e?.name === 'AbortError' && i < attempts) {
        await new Promise(r => setTimeout(r, Math.min(8000, baseDelay * Math.pow(2, i - 1))));
        continue;
      }
      break;
    }
  }
  throw last ?? new Error('Network error');
}
