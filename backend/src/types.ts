export type ModelId = string;

export interface StartSessionDto {
  prompt: string;
  models?: ModelId[];
}

export interface StreamEvent {
  type: 'status' | 'token' | 'done' | 'error';
  model: ModelId;
  data?: string;
  error?: string;
}

export interface ResponseRecord {
  model: string;
  content: string;
  startedAt: number;
  completedAt?: number;
  latencyMs?: number;
  tokensInputEst?: number;
  tokensOutputEst?: number;
  costUSD?: number;
  error?: string; // persisted error message (if any)
}

export interface SessionRecord {
  id: string;
  prompt: string;
  models: ModelId[];
  createdAt: number;
  responses: ResponseRecord[];
}
