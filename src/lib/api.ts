import { ApiKeysConfig, ChatStep, HealthStatus } from '../types';

const STORAGE_KEY = 'railguide_api_config_v1';

export function loadStoredConfig(): ApiKeysConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { railkitApiKey: '', geminiApiKey: '', model: 'gemini-3.8-flash' };
    }
    const parsed = JSON.parse(raw) as Partial<ApiKeysConfig>;
    return {
      railkitApiKey: parsed.railkitApiKey || '',
      geminiApiKey: parsed.geminiApiKey || '',
      model: parsed.model || 'gemini-3.8-flash',
    };
  } catch {
    return { railkitApiKey: '', geminiApiKey: '', model: 'gemini-3.8-flash' };
  }
}

export function saveStoredConfig(config: ApiKeysConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const cfg = loadStoredConfig();
  const headers: Record<string, string> = { ...extra };
  if (cfg.railkitApiKey.trim()) headers['x-railkit-key'] = cfg.railkitApiKey.trim();
  if (cfg.geminiApiKey.trim()) headers['x-gemini-key'] = cfg.geminiApiKey.trim();
  if (cfg.model.trim()) headers['x-gemini-model'] = cfg.model.trim();
  return headers;
}

export async function apiGet<T = unknown>(url: string): Promise<{ success: boolean; data?: T; error?: string }> {
  const res = await fetch(url, {
    headers: buildHeaders(),
  });
  return res.json();
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health', { headers: buildHeaders() });
  return res.json();
}

export async function saveServerConfig(payload: {
  railkitApiKey?: string;
  geminiApiKey?: string;
  model?: string;
  persistToEnv?: boolean;
}) {
  const res = await fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function streamRailGuideChat(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  onStatus?: (message: string) => void;
  onStep?: (step: ChatStep) => void;
}): Promise<{ reply: string; steps: ChatStep[]; model: string }> {
  const cfg = loadStoredConfig();
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      model: cfg.model || undefined,
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error('Could not connect to RailGuide AI assistant.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: { reply: string; steps: ChatStep[]; model: string } | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const chunk of events) {
      const line = chunk
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (!line) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;
      const evt = JSON.parse(jsonStr) as {
        type: 'status' | 'step' | 'done' | 'error';
        message?: string;
        step?: ChatStep;
        reply?: string;
        steps?: ChatStep[];
        model?: string;
      };

      if (evt.type === 'status' && evt.message) {
        params.onStatus?.(evt.message);
      } else if (evt.type === 'step' && evt.step) {
        params.onStep?.(evt.step);
      } else if (evt.type === 'error') {
        throw new Error(evt.message || 'Unable to complete request.');
      } else if (evt.type === 'done') {
        finalResult = {
          reply: evt.reply || '',
          steps: evt.steps || [],
          model: evt.model || 'gemini-3.8-flash',
        };
      }
    }
  }

  if (!finalResult) {
    throw new Error('Stream ended unexpectedly without a response.');
  }
  return finalResult;
}
