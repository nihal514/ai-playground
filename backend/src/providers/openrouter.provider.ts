function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

type RetryOpts = { attempts: number; baseDelayMs: number; };

export class OpenRouterProvider {
  constructor(private apiKey: string) {
    if (!apiKey) throw new Error('OPENROUTER_API_KEY missing');
  }

  private buildHeaders() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:3000',
      'X-Title': 'AI Model Playground',
    } as Record<string, string>;
  }

  private buildBody(model: string, prompt: string) {
    return JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      stream: true,
      temperature: 0.4,
      frequency_penalty: 0.6,
      presence_penalty: 0.2,
    });
  }

  private async fetchWithRetry(url: string, init: RequestInit, retry: RetryOpts) {
    let lastErr: any;
    for (let attempt = 1; attempt <= retry.attempts; attempt++) {
      const controller = new AbortController();
      const timeoutMs = parseInt(process.env.OPENROUTER_REQUEST_TIMEOUT_MS || '45000', 10);
      const to = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        clearTimeout(to);

        if (res.ok) return res;

        if (res.status === 429) {
          let delay = attempt < retry.attempts
            ? Math.min(10000, retry.baseDelayMs * Math.pow(2, attempt - 1))
            : 0;
          const ra = res.headers.get('retry-after');
          if (ra) {
            const raMs = Number(ra) * 1000;
            if (!Number.isNaN(raMs) && raMs > 0) delay = Math.max(delay, raMs);
          }
          if (attempt < retry.attempts) { await sleep(delay); continue; }
        }

        if (res.status >= 500 && res.status <= 599 && attempt < retry.attempts) {
          const delay = Math.min(10000, retry.baseDelayMs * Math.pow(2, attempt - 1));
          await sleep(delay);
          continue;
        }

        const text = await res.text().catch(() => '');
        throw new Error(`OpenRouter HTTP ${res.status} ${res.statusText}${text ? ' — ' + text : ''}`);
      } catch (e: any) {
        clearTimeout(to);
        lastErr = e;
        const abortLike = e?.name === 'AbortError';
        if ((abortLike || e?.code === 'ECONNRESET' || e?.code === 'ETIMEDOUT') && attempt < retry.attempts) {
          const delay = Math.min(10000, retry.baseDelayMs * Math.pow(2, attempt - 1));
          await sleep(delay);
          continue;
        }
        break;
      }
    }
    throw lastErr ?? new Error('OpenRouter: unknown error after retries');
  }

  async *streamChat(model: string, prompt: string): AsyncGenerator<string> {
    const url = 'https://openrouter.ai/api/v1/chat/completions';
    const headers = this.buildHeaders();
    const body = this.buildBody(model, prompt);

    const res = await this.fetchWithRetry(
      url,
      { method: 'POST', headers, body },
      { attempts: 3, baseDelayMs: 600 }
    );

    if (!res.body) throw new Error('OpenRouter: empty response body');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line.startsWith('data:')) continue;

          const payload = line.slice(5).trim();
          if (payload === '[DONE]') return;

          try {
            const obj = JSON.parse(payload);
            const delta = obj?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length) yield delta;
          } catch {
            // ignore malformed chunks
          }
        }
      }
    } catch (e: any) {
      throw new Error(e?.message || 'OpenRouter: stream interrupted');
    }
  }
}
