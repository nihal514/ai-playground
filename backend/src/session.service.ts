import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import { v4 as uuid } from 'uuid';
import { Storage } from './storage';
import { ModelId, SessionRecord, StreamEvent } from './types';
import { OpenRouterProvider } from './providers/openrouter.provider';

function estTokens(chars: number) { return Math.max(1, Math.round(chars / 4)); } // ~4 chars/token

@Injectable()
export class SessionService {
  private subjects = new Map<string, Subject<StreamEvent>>();
  private openrouter: OpenRouterProvider;
  private defaultModels: string[];

  private priceIn = parseFloat(process.env.PRICE_INPUT_USD_PER_1K || '0.15');
  private priceOut = parseFloat(process.env.PRICE_OUTPUT_USD_PER_1K || '0.60');

  constructor() {
    const key = process.env.OPENROUTER_API_KEY || '';
    if (!key) throw new Error('OPENROUTER_API_KEY missing');
    this.openrouter = new OpenRouterProvider(key);

    const envList =
      process.env.MODEL_IDS ||
      'openrouter:meta-llama/llama-3.1-8b-instruct,openrouter:mistralai/mistral-7b-instruct';
    this.defaultModels = envList.split(',').map(s => s.trim()).filter(Boolean);
  }

  startSession(prompt: string, models?: ModelId[]) {
    const id = uuid();
    const chosen = (models && models.length >= 2 ? models : this.defaultModels).slice(0, 6);

    const session: SessionRecord = {
      id,
      prompt,
      models: chosen,
      createdAt: Date.now(),
      responses: chosen.map(m => ({ model: m, content: '', startedAt: Date.now() })),
    };

    Storage.upsertSession(session);

    const subj = new Subject<StreamEvent>();
    this.subjects.set(id, subj);

    for (const model of chosen) this.runModel(session, model, prompt, subj);
    return { id };
  }

  private async runModel(session: SessionRecord, modelId: string, prompt: string, subj: Subject<StreamEvent>) {
    try {
      subj.next({ type: 'status', model: modelId, data: 'typing' });

      let output = '';
      let tick = 0;

      const streamer = this.getStreamer(modelId, prompt);
      for await (const token of streamer) {
        output += token;
        subj.next({ type: 'token', model: modelId, data: token });

        if (++tick % 25 === 0) {
          const rr = session.responses.find(r => r.model === modelId)!;
          rr.content = output;
          Storage.upsertSession(session);
        }
      }

      const completedAt = Date.now();
      const resp = session.responses.find(r => r.model === modelId)!;
      resp.content = output;
      resp.completedAt = completedAt;
      resp.latencyMs = resp.startedAt ? (completedAt - resp.startedAt) : undefined;

      const inTok = estTokens(prompt.length);
      const outTok = estTokens(output.length);
      resp.tokensInputEst = inTok;
      resp.tokensOutputEst = outTok;
      resp.costUSD = (inTok * this.priceIn + outTok * this.priceOut) / 1000;

      Storage.upsertSession(session);
      subj.next({ type: 'done', model: modelId });
    } catch (e: any) {
      const resp = session.responses.find(r => r.model === modelId);
      if (resp) {
        resp.error = e?.message || 'Unknown error';
        Storage.upsertSession(session);
      }
      subj.next({ type: 'error', model: modelId, error: e?.message || 'Unknown error' });
    }
  }

  private getStreamer(modelId: string, prompt: string): AsyncGenerator<string> {
    if (modelId.startsWith('openrouter:')) {
      const model = modelId.replace('openrouter:', '');
      return this.openrouter.streamChat(model, prompt);
    }
    throw new Error(`Unknown provider: ${modelId}`);
  }

  getStream(id: string) { return this.subjects.get(id); }
  endStream(id: string) { this.subjects.get(id)?.complete(); this.subjects.delete(id); }
  getSession(id: string) { return Storage.getSession(id); }
  listSessions() { return Storage.listSessions(); }
}
